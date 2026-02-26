import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Upload, Image as ImageIcon, Download, Loader2, Sparkles, KeyRound, AlertCircle, X } from 'lucide-react';

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

type Emotion = 'Choqué' | 'Excité' | 'Pensif' | 'Sérieux' | 'Joyeux';
type Style = 'Tech/Moderne' | 'Business' | 'Fun/Coloré' | 'Minimaliste' | 'Dramatique';

interface ThumbnailResult {
  id: number;
  url: string | null;
  loading: boolean;
  error: string | null;
}

function ApiKeyScreen({ onKeySelected }: { onKeySelected: () => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectKey = async () => {
    setLoading(true);
    setError(null);
    try {
      if (window.aistudio?.openSelectKey) {
        await window.aistudio.openSelectKey();
        // Assume success to mitigate race condition
        onKeySelected();
      } else {
        // Fallback for local dev if aistudio is not available
        onKeySelected();
      }
    } catch (e: any) {
      console.error(e);
      setError(e.message || "Erreur lors de la sélection de la clé");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F0F0F] text-white flex flex-col items-center justify-center p-4 font-sans">
      <div className="max-w-md w-full bg-[#1A1A1A] rounded-2xl p-8 border border-white/10 text-center shadow-2xl">
        <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
          <KeyRound className="w-10 h-10 text-[#FF0000]" />
        </div>
        <h1 className="text-3xl font-bold mb-4 tracking-tight">Clé API Requise</h1>
        <p className="text-gray-400 mb-8 leading-relaxed">
          Pour générer des miniatures en haute qualité avec Nano Banana Pro, vous devez sélectionner une clé API Google Cloud avec facturation activée.
          <br /><br />
          <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="text-[#FF0000] hover:text-red-400 transition-colors underline underline-offset-4">
            En savoir plus sur la facturation
          </a>
        </p>
        
        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3 text-left text-sm text-red-400">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        <button
          onClick={handleSelectKey}
          disabled={loading}
          className="w-full bg-[#FF0000] hover:bg-red-600 disabled:opacity-50 disabled:hover:bg-[#FF0000] text-white font-medium py-4 px-6 rounded-xl transition-all flex items-center justify-center gap-2 text-lg"
        >
          {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <KeyRound className="w-6 h-6" />}
          Sélectionner ma clé API
        </button>
      </div>
    </div>
  );
}

function ThumbnailGenerator({ onResetKey }: { onResetKey: () => void }) {
  const [image, setImage] = useState<{ data: string; mimeType: string; previewUrl: string } | null>(null);
  const [title, setTitle] = useState('');
  const [emotion, setEmotion] = useState<Emotion>('Choqué');
  const [style, setStyle] = useState<Style>('Tech/Moderne');
  const [intensity, setIntensity] = useState(80);
  const [isDragging, setIsDragging] = useState(false);
  
  const [results, setResults] = useState<ThumbnailResult[]>([
    { id: 1, url: null, loading: false, error: null },
    { id: 2, url: null, loading: false, error: null },
    { id: 3, url: null, loading: false, error: null },
  ]);
  const [isGenerating, setIsGenerating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      const base64Data = base64String.split(',')[1];
      setImage({ 
        data: base64Data, 
        mimeType: file.type,
        previewUrl: URL.createObjectURL(file)
      });
    };
    reader.readAsDataURL(file);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const removeImage = () => {
    if (image?.previewUrl) {
      URL.revokeObjectURL(image.previewUrl);
    }
    setImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const generateThumbnail = async (index: number) => {
    if (!image) return;
    
    setResults(prev => prev.map((r, i) => i === index ? { ...r, loading: true, error: null } : r));
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || process.env.GEMINI_API_KEY });
      
      const prompt = `Crée une miniature YouTube (YouTube thumbnail) très accrocheuse. 
Le sujet principal est la personne sur la photo fournie, mais modifie son expression faciale pour qu'elle soit clairement "${emotion}".
Le style visuel global doit être "${style}".
Ajoute le texte suivant en très gros, très lisible, impactant et stylisé : "${title}".
L'intensité, la taille et la proéminence du texte doivent être de ${intensity} sur 100 (100 étant énorme et dominant).
Génère un arrière-plan cohérent avec le thème et le style. La composition doit avoir un fort contraste, des couleurs vibrantes, typique des miniatures YouTube à succès (MrBeast, tech reviewers, etc).`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-image-preview',
        contents: {
          parts: [
            {
              inlineData: {
                data: image.data,
                mimeType: image.mimeType,
              },
            },
            {
              text: prompt,
            },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio: "16:9",
            imageSize: "1K"
          }
        }
      });

      let imageUrl = null;
      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          imageUrl = `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
          break;
        }
      }

      if (imageUrl) {
        setResults(prev => prev.map((r, i) => i === index ? { ...r, url: imageUrl, loading: false } : r));
      } else {
        throw new Error("Aucune image générée par le modèle.");
      }
      
    } catch (error: any) {
      console.error(`Generation error for variation ${index + 1}:`, error);
      
      if (error?.message?.includes("Requested entity was not found")) {
         setResults(prev => prev.map((r, i) => i === index ? { ...r, loading: false, error: "Clé API invalide ou non trouvée. Veuillez recharger la page." } : r));
         onResetKey();
      } else {
         setResults(prev => prev.map((r, i) => i === index ? { ...r, loading: false, error: error.message || "Erreur de génération" } : r));
      }
    }
  };

  const handleGenerateAll = async () => {
    if (!image || !title.trim()) return;
    setIsGenerating(true);
    
    // Run in parallel
    await Promise.all([
      generateThumbnail(0),
      generateThumbnail(1),
      generateThumbnail(2)
    ]);
    
    setIsGenerating(false);
  };

  const downloadImage = (url: string, index: number) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = `thumbnail_variation_${index + 1}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const isFormValid = image !== null && title.trim().length > 0;

  return (
    <div className="min-h-screen bg-[#0F0F0F] text-white font-sans selection:bg-[#FF0000]/30 flex flex-col">
      {/* Header */}
      <header className="border-b border-white/10 bg-[#141414] sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#FF0000] rounded-lg flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">Studio<span className="text-gray-400 font-normal">AI</span></h1>
          </div>
          <button 
            onClick={onResetKey}
            className="text-xs text-gray-500 hover:text-white transition-colors flex items-center gap-1"
          >
            <KeyRound className="w-3 h-3" />
            Changer de clé API
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Panel - Controls */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-[#1A1A1A] rounded-2xl p-6 border border-white/5 shadow-xl">
            <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-xs">1</span>
              Configuration
            </h2>

            <div className="space-y-5">
              {/* Image Upload */}
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">Photo du créateur</label>
                {!image ? (
                  <div 
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 ${
                      isDragging ? 'border-[#FF0000] bg-[#FF0000]/5' : 'border-white/10 hover:border-white/30 hover:bg-white/5'
                    }`}
                  >
                    <Upload className={`w-8 h-8 mx-auto mb-3 ${isDragging ? 'text-[#FF0000]' : 'text-gray-500'}`} />
                    <p className="text-sm text-gray-300 font-medium">Cliquez ou glissez une photo</p>
                    <p className="text-xs text-gray-500 mt-1">Portrait ou selfie recommandé</p>
                  </div>
                ) : (
                  <div className="relative rounded-xl overflow-hidden border border-white/10 group bg-black/50 aspect-[4/3] flex items-center justify-center">
                    <img src={image.previewUrl} alt="Preview" className="max-w-full max-h-full object-contain" />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <button 
                        onClick={removeImage}
                        className="bg-red-500 hover:bg-red-600 text-white p-2 rounded-full transition-colors"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                )}
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleImageUpload} 
                  accept="image/*" 
                  className="hidden" 
                />
              </div>

              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">Titre de la vidéo</label>
                <input 
                  type="text" 
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: J'AI SURVÉCU 50 HEURES..."
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-gray-600 focus:outline-none focus:border-[#FF0000] focus:ring-1 focus:ring-[#FF0000] transition-all"
                />
              </div>

              {/* Emotion */}
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">Émotion souhaitée</label>
                <select 
                  value={emotion}
                  onChange={(e) => setEmotion(e.target.value as Emotion)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#FF0000] focus:ring-1 focus:ring-[#FF0000] transition-all appearance-none"
                >
                  <option value="Choqué">😲 Choqué</option>
                  <option value="Excité">🤩 Excité</option>
                  <option value="Pensif">🤔 Pensif</option>
                  <option value="Sérieux">😐 Sérieux</option>
                  <option value="Joyeux">😄 Joyeux</option>
                </select>
              </div>

              {/* Style */}
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">Style visuel</label>
                <select 
                  value={style}
                  onChange={(e) => setStyle(e.target.value as Style)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#FF0000] focus:ring-1 focus:ring-[#FF0000] transition-all appearance-none"
                >
                  <option value="Tech/Moderne">💻 Tech / Moderne</option>
                  <option value="Business">💼 Business / Pro</option>
                  <option value="Fun/Coloré">🎨 Fun / Coloré</option>
                  <option value="Minimaliste">✨ Minimaliste</option>
                  <option value="Dramatique">🎬 Dramatique / Sombre</option>
                </select>
              </div>

              {/* Intensity */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm font-medium text-gray-400">Intensité du texte</label>
                  <span className="text-xs text-gray-500">{intensity}%</span>
                </div>
                <input 
                  type="range" 
                  min="10" 
                  max="100" 
                  value={intensity}
                  onChange={(e) => setIntensity(parseInt(e.target.value))}
                  className="w-full accent-[#FF0000] h-2 bg-white/10 rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-xs text-gray-600 mt-1">
                  <span>Discret</span>
                  <span>Imposant</span>
                </div>
              </div>
            </div>

            <button
              onClick={handleGenerateAll}
              disabled={!isFormValid || isGenerating}
              className="w-full mt-8 bg-[#FF0000] hover:bg-red-600 disabled:opacity-50 disabled:hover:bg-[#FF0000] text-white font-medium py-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,0,0,0.2)] disabled:shadow-none"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Génération en cours...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  Générer ma Thumbnail
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Panel - Results */}
        <div className="lg:col-span-8 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-xs">2</span>
              Résultats
            </h2>
            <span className="text-xs text-gray-500 bg-white/5 px-2 py-1 rounded-md">Format 16:9</span>
          </div>

          <div className="grid grid-cols-1 gap-6">
            {results.map((result, index) => (
              <div key={result.id} className="bg-[#1A1A1A] rounded-2xl overflow-hidden border border-white/5 shadow-xl group">
                {/* 16:9 Aspect Ratio Container */}
                <div className="relative aspect-video bg-black/40 flex items-center justify-center overflow-hidden">
                  {result.loading ? (
                    <div className="flex flex-col items-center gap-4 text-gray-400">
                      <Loader2 className="w-8 h-8 animate-spin text-[#FF0000]" />
                      <p className="text-sm font-medium animate-pulse">Création de la variation {index + 1}...</p>
                    </div>
                  ) : result.error ? (
                    <div className="flex flex-col items-center gap-3 text-red-400 p-6 text-center">
                      <AlertCircle className="w-8 h-8" />
                      <p className="text-sm">{result.error}</p>
                      <button 
                        onClick={() => generateThumbnail(index)}
                        className="mt-2 text-xs bg-red-500/10 hover:bg-red-500/20 px-4 py-2 rounded-lg transition-colors"
                      >
                        Réessayer
                      </button>
                    </div>
                  ) : result.url ? (
                    <>
                      <img 
                        src={result.url} 
                        alt={`Thumbnail variation ${index + 1}`} 
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-between p-6">
                        <span className="bg-black/50 backdrop-blur-md text-white text-xs font-medium px-3 py-1.5 rounded-lg border border-white/10">
                          Variation {index + 1}
                        </span>
                        <button 
                          onClick={() => downloadImage(result.url!, index)}
                          className="bg-white text-black hover:bg-gray-200 font-medium py-2 px-4 rounded-lg flex items-center gap-2 transition-colors transform translate-y-4 group-hover:translate-y-0 duration-300"
                        >
                          <Download className="w-4 h-4" />
                          Télécharger en HD
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-3 text-gray-600">
                      <ImageIcon className="w-12 h-12 opacity-20" />
                      <p className="text-sm">En attente de génération</p>
                    </div>
                  )}
                </div>
                
                {/* Mobile Download Button (visible only on small screens when image is present) */}
                {result.url && !result.loading && (
                  <div className="p-4 lg:hidden border-t border-white/5">
                    <button 
                      onClick={() => downloadImage(result.url!, index)}
                      className="w-full bg-white/10 hover:bg-white/20 text-white font-medium py-3 rounded-xl flex items-center justify-center gap-2 transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      Télécharger la variation {index + 1}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

export default function App() {
  const [hasKey, setHasKey] = useState<boolean | null>(null);

  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio?.hasSelectedApiKey) {
        try {
          const has = await window.aistudio.hasSelectedApiKey();
          setHasKey(has);
        } catch (e) {
          console.error("Error checking API key:", e);
          setHasKey(false);
        }
      } else {
        // Fallback for environments without aistudio injected
        setHasKey(true);
      }
    };
    checkKey();
  }, []);

  if (hasKey === null) {
    return (
      <div className="min-h-screen bg-[#0F0F0F] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#FF0000] animate-spin" />
      </div>
    );
  }

  if (!hasKey) {
    return <ApiKeyScreen onKeySelected={() => setHasKey(true)} />;
  }

  return <ThumbnailGenerator onResetKey={() => setHasKey(false)} />;
}

