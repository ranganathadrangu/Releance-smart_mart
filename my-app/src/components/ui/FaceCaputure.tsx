import { useRef, useState } from "react";
import Webcam from "react-webcam";
import { Camera, X, Check, RotateCcw } from "lucide-react";

interface FaceCaptureProps {
  onCapture: (faceImage: string) => void;
  onClose: () => void;
  title?: string;
}

export function FaceCapture({ onCapture, onClose, title = "Capture Face" }: FaceCaptureProps) {
  const webcamRef = useRef<Webcam>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  const handleCapture = () => {
    if (webcamRef.current) {
      const imageSrc = webcamRef.current.getScreenshot();
      if (imageSrc) {
        setCapturedImage(imageSrc);
      }
    }
  };

  const handleConfirm = () => {
    if (capturedImage) {
      onCapture(capturedImage);
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
  };

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4 backdrop-blur-md">
      {/* Container (Replaces Card) */}
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden relative">
        
        {/* Close Button (Replaces UI Button) */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 p-2 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-full transition-all active:scale-90"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <Camera className="w-6 h-6 text-blue-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-800">{title}</h2>
          </div>

          <div className="relative aspect-square bg-black rounded-2xl overflow-hidden mb-6 shadow-inner border border-gray-100">
            {!capturedImage ? (
              <>
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  screenshotFormat="image/jpeg"
                  videoConstraints={{
                    facingMode: "user",
                    width: 480,
                    height: 480
                  }}
                  className="w-full h-full object-cover"
                />
                
                {/* Face outline overlay (Improved UI) */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-3/4 h-[85%] border-2 border-blue-500/50 rounded-[100px] relative">
                    {/* Guidance Markers */}
                    <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-4 h-1 bg-blue-500"></div>
                    <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-1 bg-blue-500"></div>
                  </div>
                  {/* Darken the outside of the oval slightly */}
                  <div className="absolute inset-0 bg-black/20 ring-[80px] ring-black/40 ring-inset"></div>
                </div>
              </>
            ) : (
              <img 
                src={capturedImage} 
                alt="Captured face" 
                className="w-full h-full object-cover animate-in fade-in zoom-in duration-300" 
              />
            )}
          </div>

          <div className="space-y-4">
            {!capturedImage ? (
              <>
                <p className="text-center text-sm text-gray-500">
                  Align your face within the blue frame
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={onClose}
                    className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition-all active:scale-95"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleCapture}
                    className="flex-1 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-all shadow-lg shadow-blue-200 active:scale-95"
                  >
                    Take Photo
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-center text-sm text-gray-500">
                  Does this look good for verification?
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={handleRetake}
                    className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Retake
                  </button>
                  <button
                    onClick={handleConfirm}
                    className="flex-1 py-3 px-4 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-green-200 active:scale-95"
                  >
                    <Check className="w-4 h-4" />
                    Use Photo
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}