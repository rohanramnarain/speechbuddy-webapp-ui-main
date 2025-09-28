import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  Mic, 
  Square, 
  Play, 
  Pause, 
  RotateCcw, 
  Upload,
  Volume2,
  CheckCircle2
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface AudioRecorderProps {
  onAudioSaved: (audioBlob: Blob, transcript?: string) => void;
  disabled?: boolean;
  existingAudio?: string; // URL to existing audio
  existingTranscript?: string;
  questionId: string;
}

export function AudioRecorder({ 
  onAudioSaved, 
  disabled = false, 
  existingAudio,
  existingTranscript = '',
  questionId
}: AudioRecorderProps) {
  const { toast } = useToast();
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string>(existingAudio || '');
  const [transcript, setTranscript] = useState(existingTranscript);
  const [recordingTime, setRecordingTime] = useState(0);
  const [hasAudio, setHasAudio] = useState(!!existingAudio);
  const [waveformData, setWaveformData] = useState<number[]>([]);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const animationRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    // Initialize audio element for playback
    audioRef.current = new Audio();
    audioRef.current.addEventListener('ended', () => setIsPlaying(false));

    return () => {
      cleanup();
    };
  }, []);

  const cleanup = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    if (audioContextRef.current) audioContextRef.current.close();
    if (mediaRecorderRef.current) mediaRecorderRef.current.stop();
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          sampleRate: 24000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      // Set up audio context for visualization
      audioContextRef.current = new AudioContext({ sampleRate: 24000 });
      analyserRef.current = audioContextRef.current.createAnalyser();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);
      analyserRef.current.fftSize = 256;

      mediaRecorderRef.current = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });

      const chunks: BlobPart[] = [];
      mediaRecorderRef.current.ondataavailable = (event) => {
        chunks.push(event.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        setAudioBlob(blob);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        setHasAudio(true);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      setRecordingTime(0);
      
      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

      // Start waveform visualization
      visualizeAudio();

      toast({
        title: "Recording started",
        description: "Speak clearly into your microphone"
      });

    } catch (error) {
      toast({
        title: "Recording failed",
        description: "Could not access microphone. Please check permissions.",
        variant: "destructive"
      });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
      setWaveformData([]);
    }
  };

  const visualizeAudio = () => {
    if (!analyserRef.current) return;

    const bufferLength = analyserRef.current.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      analyserRef.current!.getByteFrequencyData(dataArray);
      
      // Create simple waveform visualization
      const waveform = [];
      const samples = 20; // Number of bars in visualization
      const step = Math.floor(bufferLength / samples);
      
      for (let i = 0; i < samples; i++) {
        const value = dataArray[i * step] || 0;
        waveform.push(Math.floor((value / 255) * 100));
      }
      
      setWaveformData(waveform);
      animationRef.current = requestAnimationFrame(draw);
    };

    draw();
  };

  const playAudio = () => {
    if (audioRef.current && audioUrl) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.src = audioUrl;
        audioRef.current.play();
        setIsPlaying(true);
      }
    }
  };

  const resetRecording = () => {
    setAudioBlob(null);
    setAudioUrl('');
    setHasAudio(false);
    setTranscript('');
    setRecordingTime(0);
    setWaveformData([]);
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.type.startsWith('audio/')) {
        const url = URL.createObjectURL(file);
        setAudioUrl(url);
        setAudioBlob(file);
        setHasAudio(true);
        toast({
          title: "Audio uploaded",
          description: "Audio file has been uploaded successfully"
        });
      } else {
        toast({
          title: "Invalid file type",
          description: "Please upload an audio file",
          variant: "destructive"
        });
      }
    }
  };

  const saveAudio = () => {
    if (audioBlob) {
      onAudioSaved(audioBlob, transcript);
      toast({
        title: "Audio saved",
        description: "Your response has been saved successfully"
      });
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Card className="w-full">
      <CardContent className="p-4">
        <div className="space-y-4">
          {/* Recording Status */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Volume2 className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium">Audio Response</span>
              {hasAudio && (
                <Badge variant="outline" className="border-green-500 text-green-700">
                  <CheckCircle2 className="w-3 h-3 mr-1" />
                  Recorded
                </Badge>
              )}
            </div>
            {isRecording && (
              <Badge variant="destructive" className="animate-pulse">
                Recording • {formatTime(recordingTime)}
              </Badge>
            )}
          </div>

          {/* Waveform Visualization */}
          {isRecording && waveformData.length > 0 && (
            <div className="flex items-end space-x-1 h-16 bg-muted/30 rounded-lg p-2">
              {waveformData.map((value, index) => (
                <div
                  key={index}
                  className="bg-primary rounded-sm flex-1 transition-all duration-75"
                  style={{ height: `${Math.max(value, 5)}%` }}
                />
              ))}
            </div>
          )}

          {/* Controls */}
          <div className="flex items-center space-x-2">
            {!isRecording && !hasAudio && (
              <Button
                onClick={startRecording}
                disabled={disabled}
                className="btn-primary"
                size="sm"
              >
                <Mic className="w-4 h-4 mr-2" />
                Start Recording
              </Button>
            )}

            {isRecording && (
              <Button
                onClick={stopRecording}
                variant="destructive"
                size="sm"
              >
                <Square className="w-4 h-4 mr-2" />
                Stop Recording
              </Button>
            )}

            {hasAudio && !isRecording && (
              <>
                <Button
                  onClick={playAudio}
                  variant="outline"
                  size="sm"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4 mr-2" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 mr-2" />
                      Play
                    </>
                  )}
                </Button>

                <Button
                  onClick={resetRecording}
                  variant="outline"
                  size="sm"
                >
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Re-record
                </Button>
              </>
            )}

            {/* File Upload Option */}
            <div className="flex-1" />
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleFileUpload}
              className="hidden"
              disabled={disabled}
            />
            <Button
              onClick={() => fileInputRef.current?.click()}
              variant="outline"
              size="sm"
              disabled={disabled}
            >
              <Upload className="w-4 h-4 mr-2" />
              Upload File
            </Button>
          </div>

          {/* Transcript */}
          {hasAudio && (
            <div className="space-y-2">
              <Label htmlFor={`transcript-${questionId}`}>
                Transcript (editable)
              </Label>
              <textarea
                id={`transcript-${questionId}`}
                className="w-full p-3 border border-input rounded-lg focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none resize-none"
                placeholder="Your transcript will appear here, or you can type/edit it manually..."
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                rows={3}
                disabled={disabled}
                aria-label="Audio transcript"
              />
            </div>
          )}

          {/* Save Button */}
          {hasAudio && (
            <Button
              onClick={saveAudio}
              className="w-full btn-primary"
              disabled={disabled}
            >
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Save Response
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}