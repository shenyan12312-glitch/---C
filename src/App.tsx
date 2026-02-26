import { useState, useCallback, ChangeEvent, DragEvent, useMemo, useRef, useEffect } from 'react';
import { Upload, Palette, Download, Loader, Image as ImageIcon, X, Target, Check, ChevronsUpDown } from 'lucide-react';
import { editImage } from './gemini';

interface PantoneColor {
  pantone: string;
  hex: string;
}

export default function App() {
  const [image, setImage] = useState<string | null>(null);
  const [originalImageFile, setOriginalImageFile] = useState<File | null>(null);
  const [recoloredImage, setRecoloredImage] = useState<string | null>(null);
  const [pantoneColor, setPantoneColor] = useState('');
  const [selectedColor, setSelectedColor] = useState<PantoneColor | null>(null);
  const [targetArea, setTargetArea] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allColors, setAllColors] = useState<PantoneColor[]>([]);

  // Combobox state
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const comboboxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/data/pantone-coated.json')
      .then((response) => response.json())
      .then((data) => setAllColors(data))
      .catch((error) => console.error('Error fetching Pantone colors:', error));
  }, []);


  // Close combobox when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (comboboxRef.current && !comboboxRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [comboboxRef]);

  const filteredColors = useMemo(() => {
    return query === ''
      ? allColors
      : allColors.filter((color) => {
          return (
            color.pantone.toLowerCase().includes(query.toLowerCase())
          );
        });
  }, [query, allColors]);

  const handleImageUpload = (file: File) => {
    setOriginalImageFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      setImage(event.target?.result as string);
      setRecoloredImage(null); // Reset recolored image on new upload
    };
    reader.readAsDataURL(file);
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleImageUpload(e.target.files[0]);
    }
  };

  const onDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageUpload(e.dataTransfer.files[0]);
    }
  }, []);

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const removeImage = () => {
    setImage(null);
    setOriginalImageFile(null);
    setRecoloredImage(null);
  }

  const handleGenerate = async () => {
    if (!originalImageFile || !selectedColor) return;

    setIsLoading(true);
    setError(null);
    setRecoloredImage(null);

    try {
      const result = await editImage(originalImageFile, selectedColor.pantone, selectedColor.hex, targetArea);
      if (result) {
        setRecoloredImage(result);
      } else {
        setError('Failed to recolor image. The API did not return an image.');
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800">
      <header className="bg-white border-b border-slate-200">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Pantone Product Recolor AI</h1>
        </div>
      </header>

      <main className="container mx-auto p-4 sm:p-6 lg:p-8">
        <div className="max-w-4xl mx-auto grid grid-cols-1 gap-8">
          {/* Left Column: Upload and Controls */}
          <div className="space-y-6">
            <div 
              className="relative p-1 bg-white rounded-xl shadow-sm border border-slate-200"
              onDrop={onDrop}
              onDragOver={onDragOver}
            >
              <div className="p-4 border-2 border-slate-300 border-dashed rounded-lg">
                <div className="space-y-2 text-center">
                  {image ? (
                    <div className="relative group">
                       <img src={image} alt="Uploaded product" className="max-h-72 mx-auto rounded-md" />
                       <button onClick={removeImage} className="absolute top-2 right-2 bg-white/70 backdrop-blur-sm rounded-full p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white transition-all opacity-0 group-hover:opacity-100">
                         <X size={18} />
                       </button>
                    </div>
                  ) : (
                    <div className="py-10">
                      <ImageIcon className="mx-auto h-12 w-12 text-slate-400" />
                      <div className="mt-4 flex text-sm text-slate-600 justify-center">
                        <label htmlFor="image-upload" className="relative cursor-pointer bg-white rounded-md font-medium text-indigo-600 hover:text-indigo-500 focus-within:outline-none">
                          <span>Upload a file</span>
                          <input id="image-upload" name="image-upload" type="file" className="sr-only" accept="image/png, image/jpeg" onChange={onFileChange} />
                        </label>
                        <p className="pl-1">or drag and drop</p>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">PNG, JPG up to 10MB</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="relative" ref={comboboxRef}>
                <label htmlFor="pantone-color" className="block text-sm font-medium text-slate-700">请输入潘通色号 (e.g., 185 C)</label>
                <div className="mt-2 relative rounded-md shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Palette className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    name="pantone-color"
                    id="pantone-color"
                    className="focus:ring-indigo-500 focus:border-indigo-500 block w-full pl-10 pr-10 sm:text-sm border-slate-300 rounded-md p-3"
                    placeholder="Search or type code..."
                    value={pantoneColor}
                    onChange={(e) => {
                      setPantoneColor(e.target.value);
                      setQuery(e.target.value);
                      setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    autoComplete="off"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center cursor-pointer" onClick={() => setOpen(!open)}>
                    <ChevronsUpDown className="h-4 w-4 text-slate-400" />
                  </div>
                </div>
                
                {open && (
                  <ul className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none sm:text-sm">
                    {filteredColors.length === 0 && query !== '' ? (
                      <li className="cursor-default select-none relative py-2 pl-3 pr-9 text-slate-500">
                        No results found. Use "{query}"
                      </li>
                    ) : (
                      filteredColors.map((color) => (
                        <li
                          key={color.pantone}
                          className="cursor-pointer select-none relative py-2 pl-3 pr-9 hover:bg-indigo-50 text-slate-900"
                          onClick={() => {
                            setPantoneColor(color.pantone);
                            setSelectedColor(color);
                            setQuery(color.pantone);
                            setOpen(false);
                          }}
                        >
                          <div className="flex items-center">
                            <span
                              className="flex-shrink-0 inline-block h-4 w-4 rounded-full border border-slate-200 mr-3"
                              style={{ backgroundColor: color.hex }}
                            ></span>
                            <span className="font-medium block truncate">
                              {color.pantone}
                            </span>
                          </div>
                        </li>
                      ))
                    )}
                  </ul>
                )}
              </div>

              <div>
                <label htmlFor="target-area" className="block text-sm font-medium text-slate-700">描述改色区域 (Optional)</label>
                <div className="mt-2 relative rounded-md shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Target className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    name="target-area"
                    id="target-area"
                    className="focus:ring-indigo-500 focus:border-indigo-500 block w-full pl-10 sm:text-sm border-slate-300 rounded-md p-3"
                    placeholder="e.g., shoes, shirt"
                    value={targetArea}
                    onChange={(e) => setTargetArea(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <button
              onClick={handleGenerate}
              disabled={!image || !selectedColor || isLoading}
              className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-md shadow-sm text-base font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-400 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
            >
              {isLoading ? (
                <><Loader className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" /> Processing...</>
              ) : (
                '一键换色 (Generate)'
              )}
            </button>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>

          {/* Results Section */}
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h3 className="font-medium text-slate-600 text-sm">Recolored Image</h3>
              <div className="aspect-square w-full bg-slate-100 rounded-lg overflow-hidden border border-slate-200 flex items-center justify-center">
                {isLoading ? 
                  <Loader className="h-8 w-8 text-slate-400 animate-spin" /> : 
                  recoloredImage ? <img src={recoloredImage} alt="Recolored" className="object-contain w-full h-full" /> : 
                  image ? <img src={image} alt="Original Preview" className="object-contain w-full h-full opacity-50" /> : <div className="p-4 text-slate-400 text-sm">Your result will appear here</div>}
              </div>
                {recoloredImage && !isLoading && (
                <a
                  href={recoloredImage}
                  download="recolored-image.png"
                  className="mt-2 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                >
                  <Download className="-ml-1 mr-2 h-5 w-5" />
                  Download
                </a>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
