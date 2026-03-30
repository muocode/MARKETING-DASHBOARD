"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { 
  ChevronRight, 
  ChevronLeft, 
  Plus, 
  Briefcase, 
  Building2, 
  Clock, 
  TrendingUp,
  CheckCircle2,
  AlertCircle
} from "lucide-react";

const STAGES = [
  "Marketing Pitch",
  "Client Responds",
  "CEO Office Receives",
  "CEO Marks to Departments",
  "Production Assessment",
  "Editorial Assessment",
  "Procurement Costing",
  "Quotation Prepared",
  "CEO Signs Quote",
  "Quote Sent",
  "Work in Progress",
  "Invoice Prepared",
  "CEO Signs Invoice",
  "Invoice Sent",
  "Client Requests Payment Details",
  "Payment Received"
];

interface Project {
  id: string;
  name: string;
  client: string;
  stageIndex: number;
  priority: string;
  created_at: string;
}

export default function Dashboard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newPitch, setNewPitch] = useState({ name: "", client: "", priority: "Medium" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    // 1. Fetch initial projects
    const fetchProjects = async () => {
      try {
        const { data, error: err } = await supabase
          .from('projects')
          .select('*')
          .order('created_at', { ascending: false });
          
        if (err) throw err;
        setProjects(data || []);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();

    // 2. Subscribe to realtime updates
    const channel = supabase
      .channel('projects_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'projects' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setProjects(prev => {
               // Prevent duplicates
               if (prev.find(p => p.id === payload.new.id)) return prev;
               return [payload.new as Project, ...prev];
            });
          } else if (payload.eventType === 'UPDATE') {
            setProjects(prev => prev.map(p => 
              p.id === payload.new.id ? (payload.new as Project) : p
            ));
          } else if (payload.eventType === 'DELETE') {
            setProjects(prev => prev.filter(p => p.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const moveProject = async (id: string, currentStage: number, direction: 'forward' | 'backward') => {
    const newIndex = direction === 'forward' 
      ? Math.min(currentStage + 1, STAGES.length - 1)
      : Math.max(currentStage - 1, 0);

    // Optimistic UI update
    setProjects(prev => prev.map(p => p.id === id ? { ...p, stageIndex: newIndex } : p));

    // Persist to DB
    const { error: err } = await supabase
      .from('projects')
      .update({ stageIndex: newIndex })
      .eq('id', id);

    if (err) {
      console.error("Failed to update project stage:", err);
      // Revert optimistic update
      setProjects(prev => prev.map(p => p.id === id ? { ...p, stageIndex: currentStage } : p));
      alert("Failed to save changes. Make sure your .env.local has the correct Supabase keys.");
    }
  };

  const handleCreatePitch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPitch.name || !newPitch.client) return;
    
    setIsSubmitting(true);
    try {
      const { error: err } = await supabase
        .from('projects')
        .insert([{
          name: newPitch.name,
          client: newPitch.client,
          priority: newPitch.priority,
          stageIndex: 0 // New pitches start at stage 0 (Marketing Pitch)
        }]);
        
      if (err) throw err;
      
      // Reset and close modal
      setIsModalOpen(false);
      setNewPitch({ name: "", client: "", priority: "Medium" });
    } catch (err: any) {
      alert("Failed to create pitch: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case 'High': return 'text-red-400 bg-red-400/10 border-red-400/20';
      case 'Medium': return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20';
      case 'Low': return 'text-green-400 bg-green-400/10 border-green-400/20';
      default: return 'text-slate-400 bg-slate-400/10 border-slate-400/20';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#0f172a] text-white">
        <div className="animate-pulse flex flex-col items-center">
          <TrendingUp className="w-10 h-10 text-blue-500 mb-4" />
          <p className="tracking-widest text-slate-400 text-sm font-medium">LOADING PIPELINE...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen min-w-0 bg-[#0f172a] relative">
      {/* Header */}
      <header className="flex-none bg-slate-900 border-b border-slate-800 px-6 py-4 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
            <TrendingUp className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Marketing Dashboard</h1>
            <div className="mt-1 flex items-center">
              <span className="bg-gradient-to-r from-blue-400 to-indigo-400 text-transparent bg-clip-text text-xs uppercase font-black tracking-[0.2em] drop-shadow-sm">
                POWERED BY NOAH'S ARK
              </span>
            </div>
          </div>
        </div>
        
        <button 
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 transition-colors text-white px-5 py-2.5 rounded-lg text-sm font-semibold shadow-lg shadow-blue-600/20 transition-all hover:scale-[1.02] active:scale-95"
          onClick={() => setIsModalOpen(true)}
        >
          <Plus className="w-4 h-4" />
          New Pitch
        </button>
      </header>

      {/* Main Kanban Board Area */}
      {error ? (
        <div className="flex-1 flex items-center justify-center p-8 bg-[#0f172a]">
            <div className="max-w-md w-full bg-slate-800/80 border border-red-500/20 rounded-2xl p-6 text-center shadow-xl">
              <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                 <AlertCircle className="w-8 h-8 text-red-400" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">Supabase Connection Error</h3>
              <p className="text-sm text-slate-400 mb-4">{error}</p>
              <div className="text-xs text-left bg-slate-900/50 p-4 rounded-lg mb-4 text-slate-300">
                1. Make sure <code className="text-blue-400">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="text-blue-400">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> are correctly set in your <code className="text-blue-400">.env.local</code> file.<br/><br/>
                2. Run the <code className="text-emerald-400">db_setup.sql</code> script in your Supabase SQL editor.
              </div>
              <button 
                className="bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                onClick={() => window.location.reload()}
              >
                Retry Connection
              </button>
            </div>
        </div>
      ) : (
        <div className="flex-1 overflow-x-auto overflow-y-hidden kanban-scroll overscroll-x-contain">
          <div className="flex h-full p-6 gap-6 w-max">
            {STAGES.map((stage, stageIndex) => {
              const stageProjects = projects.filter(p => p.stageIndex === stageIndex);
              const isDone = stageIndex === STAGES.length - 1;
              
              return (
                <div 
                  key={stage} 
                  className="flex flex-col w-[320px] max-h-full shrink-0 bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden"
                >
                  {/* Column Header */}
                  <div className="flex items-center justify-between p-4 border-b border-slate-700/50 bg-slate-800/80">
                    <div className="flex items-center gap-2">
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      ) : (
                        <div className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-300">
                          {stageIndex + 1}
                        </div>
                      )}
                      <h2 className="font-semibold text-slate-200 text-sm">{stage}</h2>
                    </div>
                    <span className="bg-slate-700 text-slate-300 text-xs font-bold px-2.5 py-1 rounded-full">
                      {stageProjects.length}
                    </span>
                  </div>

                  {/* Column Body */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-4 kanban-scroll">
                    {stageProjects.length === 0 ? (
                      <div className="h-24 border-2 border-dashed border-slate-700/50 rounded-lg flex flex-col items-center justify-center text-slate-500">
                        <AlertCircle className="w-6 h-6 mb-2 opacity-50" />
                        <span className="text-xs font-medium">No projects here</span>
                      </div>
                    ) : (
                      stageProjects.map(project => (
                        <div 
                          key={project.id}
                          className="bg-slate-700/40 border border-slate-600/50 rounded-xl p-4 hover:bg-slate-700/60 transition-colors group shadow-lg shadow-black/10"
                        >
                          <div className="flex justify-between items-start mb-3">
                            <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded-md border ${getPriorityColor(project.priority)}`}>
                              {project.priority} PRIORITY
                            </span>
                          </div>
                          
                          <h3 className="font-bold text-white text-base mb-1 leading-tight group-hover:text-blue-400 transition-colors">
                            {project.name}
                          </h3>
                          
                          <div className="flex items-center text-slate-400 text-xs mt-3 gap-3">
                            <div className="flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5" />
                              <span className="truncate max-w-[120px]">{project.client}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5" />
                              <span>Active</span>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center justify-between mt-5 pt-4 border-t border-slate-600/50">
                            <button 
                              onClick={() => moveProject(project.id, project.stageIndex, 'backward')}
                              disabled={stageIndex === 0}
                              className="p-1.5 rounded-md hover:bg-slate-600 text-slate-400 disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed"
                              title="Move Backward"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            
                            <div className="w-6 h-6 rounded-full bg-slate-600 flex items-center justify-center shadow-inner">
                              <Briefcase className="w-3 h-3 text-slate-300" />
                            </div>

                            <button 
                              onClick={() => moveProject(project.id, project.stageIndex, 'forward')}
                              disabled={isDone}
                              className="p-1.5 rounded-md hover:bg-blue-600/20 text-blue-400 disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed"
                              title="Move Forward"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* New Pitch Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-800">
              <h2 className="text-xl font-bold text-white">Create New Pitch</h2>
              <p className="text-sm text-slate-400 mt-1">Enter the details for the new marketing flow project.</p>
            </div>
            
            <form onSubmit={handleCreatePitch} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Project Name</label>
                <input 
                  type="text" 
                  required
                  value={newPitch.name}
                  onChange={e => setNewPitch({...newPitch, name: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
                  placeholder="e.g. Summer Ad Campaign"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Client Name</label>
                <input 
                  type="text" 
                  required
                  value={newPitch.client}
                  onChange={e => setNewPitch({...newPitch, client: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
                  placeholder="e.g. Acme Corp"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Priority</label>
                <select 
                  value={newPitch.priority}
                  onChange={e => setNewPitch({...newPitch, priority: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
                >
                  <option value="Low">Low Priority</option>
                  <option value="Medium">Medium Priority</option>
                  <option value="High">High Priority</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 mt-8">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg shadow-blue-600/20"
                >
                  {isSubmitting ? 'Creating...' : 'Create Pitch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
