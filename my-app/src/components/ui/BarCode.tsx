import { useEffect, useRef, useState } from "react";
import Webcam from "react-webcam";
import { BrowserMultiFormatReader } from "@zxing/library";
import { Camera, X, SwitchCamera } from "lucide-react";

interface BarcodeScannerProps {
  onScan: (barcode: string, imageData: string) => void;
  onClose: () => void;
}

export function BarcodeScanner({ onScan, onClose }: BarcodeScannerProps) {
  const webcamRef = useRef<Webcam>(null);
  const [isScanning, setIsScanning] = useState(true);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
  const scannerRef = useRef<BrowserMultiFormatReader>(new BrowserMultiFormatReader());
  const requestRef = useRef<number | null>(null);

  const toggleCamera = () => {
    setFacingMode((prev) => (prev === "user" ? "environment" : "user"));
  };

  useEffect(() => {
    const scan = async () => {
      if (!webcamRef.current || !isScanning) return;

      const imageSrc = webcamRef.current.getScreenshot();
      if (!imageSrc) {
        requestRef.current = requestAnimationFrame(scan);
        return;
      }

      try {
        const img = new Image();
        img.src = imageSrc;
        await new Promise((resolve) => {
          img.onload = resolve;
        });

        const result = await scannerRef.current.decodeFromImageElement(img);
        if (result) {
          const barcodeText = result.getText();
          onScan(barcodeText, imageSrc);
          setIsScanning(false);
        } else {
          requestRef.current = requestAnimationFrame(scan);
        }
      } catch {
        // No barcode found in this frame, try the next one
        requestRef.current = requestAnimationFrame(scan);
      }
    };

    if (isScanning) {
      requestRef.current = requestAnimationFrame(scan);
    }

    return () => {
      setIsScanning(false);
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [isScanning, onScan]);

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      {/* Container (Replaces Card) */}
      <div className="w-full max-w-md bg-white rounded-2xl overflow-hidden shadow-2xl relative">
        
        {/* Header Controls */}
        <div className="absolute top-4 left-4 right-4 flex justify-between z-20">
          <button
            onClick={toggleCamera}
            className="p-2 bg-black/50 hover:bg-black/70 text-white rounded-full transition-colors backdrop-blur-md"
          >
            <SwitchCamera className="w-6 h-6" />
          </button>
          <button
            onClick={onClose}
            className="p-2 bg-black/50 hover:bg-black/70 text-white rounded-full transition-colors backdrop-blur-md"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 pt-16">
          <div className="flex items-center gap-2 mb-4">
            <Camera className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-bold text-gray-800">Scan Barcode</h2>
          </div>

          <div className="relative aspect-square bg-black rounded-xl overflow-hidden mb-6 shadow-inner">
            <Webcam
              ref={webcamRef}
              audio={false}
              screenshotFormat="image/jpeg"
              videoConstraints={{
                facingMode: { ideal: facingMode },
                width: 720,
                height: 720
              }}
              className="w-full h-full object-cover"
            />

            {/* Scanning overlay frame */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="relative w-3/4 h-3/4 border-2 border-white/20 rounded-lg">
                {/* Corner Accents */}
                <div className="absolute -top-1 -left-1 w-10 h-10 border-t-4 border-l-4 border-blue-500 rounded-tl-lg"></div>
                <div className="absolute -top-1 -right-1 w-10 h-10 border-t-4 border-r-4 border-blue-500 rounded-tr-lg"></div>
                <div className="absolute -bottom-1 -left-1 w-10 h-10 border-b-4 border-l-4 border-blue-500 rounded-bl-lg"></div>
                <div className="absolute -bottom-1 -right-1 w-10 h-10 border-b-4 border-r-4 border-blue-500 rounded-br-lg"></div>
                
                {/* Scanning line animation */}
                <div className="w-full h-1 bg-blue-500/50 absolute top-0 animate-scan"></div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <p className="text-center text-sm text-gray-500 font-medium">
              Center the barcode inside the blue corners
            </p>
            
            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={toggleCamera}
                className="flex items-center justify-center gap-2 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition-all active:scale-95"
              >
                <SwitchCamera className="w-4 h-4" />
                Flip
              </button>
              <button 
                onClick={onClose}
                className="flex items-center justify-center gap-2 py-3 px-4 bg-red-50 hover:bg-red-100 text-red-600 font-semibold rounded-xl transition-all active:scale-95"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes scan {
          0% { top: 0; opacity: 0; }
          50% { opacity: 1; }
          100% { top: 100%; opacity: 0; }
        }
        .animate-scan {
          position: absolute;
          animation: scan 2s linear infinite;
        }
      `}</style>
    </div>
  );
}