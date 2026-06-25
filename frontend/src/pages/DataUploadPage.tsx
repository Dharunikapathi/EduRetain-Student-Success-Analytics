import React, { useState, useRef, useEffect } from 'react';
import { Upload, FileText, CheckCircle, XCircle, AlertCircle, Loader2, Play, Cpu, Clock, RefreshCw, Check } from 'lucide-react';
import { apiService } from '../services/api';
import toast from 'react-hot-toast';

interface OuladFileConfig {
  key: string;
  name: string;
  desc: string;
}

const DataUploadPage: React.FC = () => {
  const ouladFiles: OuladFileConfig[] = [
    { key: 'studentInfo.csv', name: 'studentInfo.csv', desc: 'Demographics: gender, region, education, age, IMD' },
    { key: 'studentAssessment.csv', name: 'studentAssessment.csv', desc: 'Student Scores: assessment grades, date submitted' },
    { key: 'studentVle.csv', name: 'studentVle.csv', desc: 'VLE Activity: click counts per day, activity type' },
    { key: 'studentRegistration.csv', name: 'studentRegistration.csv', desc: 'Registrations: course module presentation dates' },
    { key: 'assessments.csv', name: 'assessments.csv', desc: 'Assessments Info: weight, assessment type, module' },
    { key: 'courses.csv', name: 'courses.csv', desc: 'Courses Info: module presentations, length in days' },
    { key: 'vle.csv', name: 'vle.csv', desc: 'VLE Resources: website resource lists, modules' },
  ];

  // Selected files dictionary
  const [selectedFiles, setSelectedFiles] = useState<Record<string, File>>({});
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<any | null>(null);

  // Model training status states
  const [trainingStatus, setTrainingStatus] = useState<any | null>(null);
  const [training, setTraining] = useState(false);
  const [polling, setPolling] = useState(false);

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Fetch initial model status to see if it's already trained
  const checkModelStatus = async () => {
    try {
      const status = await apiService.getTrainingStatus();
      setTrainingStatus(status);
      if (status?.status === 'running') {
        startPolling();
      }
    } catch {}
  };

  useEffect(() => {
    checkModelStatus();
  }, []);

  const handleFileChange = (key: string, file: File) => {
    if (!file.name.endsWith('.csv')) {
      toast.error('Only CSV files are supported');
      return;
    }
    setSelectedFiles(prev => ({
      ...prev,
      [key]: file
    }));
  };

  const handleProcessDataset = async () => {
    const filesToUpload = Object.values(selectedFiles);
    if (filesToUpload.length === 0) {
      toast.error('Please select at least one dataset file to process');
      return;
    }

    setUploading(true);
    setUploadResult(null);

    const form = new FormData();
    filesToUpload.forEach(file => {
      // Append using key 'files' to match backend API list
      form.append('files', file);
    });

    try {
      // Note: We bypass auto_train on upload to give a clean dedicated "Retrain Model" callout later
      const data = await apiService.uploadDataset(form, false);
      setUploadResult(data);
      toast.success('All selected dataset files processed successfully');
      setSelectedFiles({}); // Clear selection
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? 'Dataset processing failed');
    } finally {
      setUploading(false);
    }
  };

  const handleRetrainModel = async () => {
    setTraining(true);
    try {
      await apiService.triggerTraining();
      toast.success('AI retraining pipeline started successfully!');
      startPolling();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? 'Failed to trigger training');
      setTraining(false);
    }
  };

  const startPolling = () => {
    setPolling(true);
    const interval = setInterval(async () => {
      try {
        const s = await apiService.getTrainingStatus();
        setTrainingStatus(s);
        if (s?.status === 'completed' || s?.status === 'failed') {
          clearInterval(interval);
          setTraining(false);
          setPolling(false);
          toast[s.status === 'completed' ? 'success' : 'error'](
            s.status === 'completed' ? 'Model retraining complete!' : 'Model retraining failed'
          );
        }
      } catch {
        clearInterval(interval);
        setTraining(false);
        setPolling(false);
      }
    }, 3000);
  };

  const isModelRunning = trainingStatus?.status === 'running' || training || polling;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Title */}
      <div className="border-b border-slate-200 pb-4.5">
        <h2 className="text-xl font-bold text-slate-800 tracking-tight">Dataset Management</h2>
        <p className="text-xs text-slate-500 font-semibold mt-0.5">Ingest institutional datasets and retrain the machine learning prediction models</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Files upload grid */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-0.5">OULAD Dataset Schemas</h3>
              <p className="text-xs text-slate-500 font-semibold">Select the Open University Learning Analytics Dataset (OULAD) files to upload</p>
            </div>

            <div className="space-y-3">
              {ouladFiles.map(file => {
                const selectedFile = selectedFiles[file.key];
                return (
                  <div key={file.key} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 border border-slate-100 rounded-xl bg-slate-50/50 hover:bg-slate-50 transition-colors gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <FileText size={15} className="text-slate-400" />
                        <span className="text-xs font-bold text-slate-700">{file.name}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">{file.desc}</p>
                    </div>

                    <div className="flex items-center gap-3">
                      {selectedFile ? (
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-100 font-bold flex items-center gap-1">
                            <Check size={10} />
                            Selected
                          </span>
                          <button
                            onClick={() => setSelectedFiles(prev => {
                              const next = { ...prev };
                              delete next[file.key];
                              return next;
                            })}
                            className="text-[10px] font-bold text-red-500 hover:text-red-700 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400 bg-slate-100 px-2 py-1 rounded-md border border-slate-200/50 font-bold">
                          Missing
                        </span>
                      )}

                      <input
                        type="file"
                        accept=".csv"
                        ref={el => { fileInputRefs.current[file.key] = el; }}
                        onChange={e => {
                          const f = e.target.files?.[0];
                          if (f) handleFileChange(file.key, f);
                        }}
                        className="hidden"
                      />
                      <button
                        onClick={() => fileInputRefs.current[file.key]?.click()}
                        className="p-1.5 border border-slate-200 hover:border-slate-300 rounded-lg text-[10px] font-bold text-slate-600 hover:text-slate-800 bg-white transition-colors cursor-pointer"
                      >
                        Choose File
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                onClick={handleProcessDataset}
                disabled={uploading || Object.keys(selectedFiles).length === 0}
                className="btn-primary py-2.5 px-6 text-xs flex items-center gap-2"
              >
                {uploading ? (
                  <><Loader2 size={14} className="animate-spin" /> <span>Processing Dataset...</span></>
                ) : (
                  <><Upload size={14} /> <span>Process Dataset ({Object.keys(selectedFiles).length} files)</span></>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Information & Actions */}
        <div className="space-y-6">
          {/* Action Box: Retrain Model */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
              <Cpu size={18} />
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-0.5">Model Training</h3>
              <p className="text-[10px] text-slate-400 font-semibold leading-relaxed">
                Update risk factors, predictive weights, and student risk assessments by retraining the machine learning classifier model.
              </p>
            </div>

            {trainingStatus && (
              <div className="p-3 bg-slate-50 border border-slate-200/50 rounded-xl space-y-2 text-xs">
                <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <span>Last retrained</span>
                  {trainingStatus.trained_at && (
                    <span>{new Date(trainingStatus.trained_at).toLocaleDateString()}</span>
                  )}
                </div>
                
                <div className="flex justify-between items-center font-semibold text-slate-600">
                  <span>Status</span>
                  <span className={`uppercase text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${
                    trainingStatus.status === 'completed' ? 'text-emerald-700 bg-emerald-50 border-emerald-100' :
                    trainingStatus.status === 'running' ? 'text-indigo-700 bg-indigo-50 border-indigo-100' :
                    trainingStatus.status === 'failed' ? 'text-red-700 bg-red-50 border-red-100' :
                    'text-slate-500 bg-slate-100 border-slate-200'
                  }`}>
                    {trainingStatus.status || 'not retrained'}
                  </span>
                </div>
              </div>
            )}

            {isModelRunning && trainingStatus && (
              <div className="space-y-1.5">
                <div className="progress-track h-1.5">
                  <div
                    className="progress-fill h-full bg-indigo-600 rounded-full transition-all duration-300"
                    style={{ width: `${trainingStatus.progress ?? 50}%` }}
                  />
                </div>
                <div className="flex justify-between items-center text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                  <span>{trainingStatus.current_step || 'Fitting hyperparameters...'}</span>
                  <span>{trainingStatus.progress ?? 50}%</span>
                </div>
              </div>
            )}

            <button
              onClick={handleRetrainModel}
              disabled={isModelRunning}
              className="btn-primary w-full py-2.5 text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              {isModelRunning ? (
                <><RefreshCw size={14} className="animate-spin" /> <span>Retraining Pipeline...</span></>
              ) : (
                <><RefreshCw size={14} /> <span>Retrain Model</span></>
              )}
            </button>
          </div>

          {/* Dataset Guidelines */}
          <div className="bg-slate-50/50 p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Guidelines</h3>
            <ul className="space-y-2 text-[10px] font-semibold text-slate-500 leading-relaxed list-disc list-inside">
              <li>Upload only clean CSVs matching OULAD naming conventions.</li>
              <li>Columns must contain valid student keys and modules.</li>
              <li>Always process the files before initiating model retraining.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Results Log Summary */}
      {uploadResult && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs animate-fade-in space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <div className={`w-8.5 h-8.5 rounded-xl flex items-center justify-center flex-shrink-0 ${
              uploadResult.errors_count === 0 ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-amber-50 text-amber-600 border border-amber-100'
            }`}>
              {uploadResult.errors_count === 0 ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
            </div>
            <div>
              <span className="text-sm font-bold text-slate-800 block">Processing Statistics</span>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mt-0.5">Summary of dataset import logs</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-6">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/50 text-center">
              <div className="text-2xl font-bold text-slate-800 leading-none">{uploadResult.records_processed ?? 0}</div>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-2.5">Records Processed</div>
            </div>
            <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100 text-center">
              <div className="text-2xl font-bold text-indigo-600 leading-none">{uploadResult.records_created ?? 0}</div>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-2.5">Records Created</div>
            </div>
            <div className="p-4 rounded-xl bg-red-50 border border-red-100 text-center">
              <div className="text-2xl font-bold text-red-600 leading-none">{uploadResult.errors_count ?? 0}</div>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-2.5">Errors Encountered</div>
            </div>
          </div>

          {uploadResult.errors?.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">Error Log Snippets</span>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {uploadResult.errors.slice(0, 5).map((err: string, i: number) => (
                  <div key={i} className="text-xs font-semibold text-red-600 flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-100">
                    <XCircle size={13} className="flex-shrink-0" />
                    <span>{err}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DataUploadPage;
