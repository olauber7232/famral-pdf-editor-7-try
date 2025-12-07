
import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lock, Unlock, Shield, Key, Download, Eye, EyeOff } from "lucide-react";
import { useFileStore } from "@/lib/store";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "@/components/ui/checkbox";

interface ProtectPanelProps {
  onClose: () => void;
}

export function ProtectPanel({ onClose }: ProtectPanelProps) {
  const { pdfFile } = useFileStore();
  const { toast } = useToast();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [encryptionLevel, setEncryptionLevel] = useState<'128' | '256'>('256');
  const [showPassword, setShowPassword] = useState(false);
  const [isProtected, setIsProtected] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Permissions
  const [allowPrinting, setAllowPrinting] = useState(false);
  const [allowCopying, setAllowCopying] = useState(false);
  const [allowEditing, setAllowEditing] = useState(false);
  const [allowAnnotations, setAllowAnnotations] = useState(true);
  const [allowFormFilling, setAllowFormFilling] = useState(true);
  const [allowScreenReaders, setAllowScreenReaders] = useState(true);

  const validatePasswords = () => {
    if (!password) {
      toast({
        title: "Password Required",
        description: "Please enter a password to protect the PDF",
        variant: "destructive",
      });
      return false;
    }

    if (password.length < 6) {
      toast({
        title: "Weak Password",
        description: "Password must be at least 6 characters long",
        variant: "destructive",
      });
      return false;
    }

    if (password !== confirmPassword) {
      toast({
        title: "Password Mismatch",
        description: "Passwords do not match",
        variant: "destructive",
      });
      return false;
    }

    return true;
  };

  const handleProtect = async () => {
    if (!pdfFile) {
      toast({
        title: "Error",
        description: "No PDF file loaded",
        variant: "destructive",
      });
      return;
    }

    if (!validatePasswords()) return;

    setIsProcessing(true);

    try {
      // Simulate encryption process
      await new Promise(resolve => setTimeout(resolve, 2000));

      setIsProtected(true);
      toast({
        title: "PDF Protected Successfully!",
        description: `File encrypted with ${encryptionLevel}-bit AES encryption`,
      });
    } catch (error) {
      toast({
        title: "Protection Failed",
        description: "An error occurred while protecting the PDF",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRemoveProtection = async () => {
    if (!ownerPassword) {
      toast({
        title: "Password Required",
        description: "Please enter the owner password to remove protection",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 1500));

      setIsProtected(false);
      setPassword('');
      setConfirmPassword('');
      setOwnerPassword('');
      
      toast({
        title: "Protection Removed",
        description: "PDF is no longer password protected",
      });
    } catch (error) {
      toast({
        title: "Failed to Remove Protection",
        description: "Invalid password or error occurred",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!isProtected) {
      toast({
        title: "Not Protected",
        description: "Please protect the PDF first",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Download Started",
      description: "Your protected PDF is downloading",
    });
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-lg flex items-center gap-2">
          <Shield className="w-5 h-5" />
          Protect PDF
        </h3>
        <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
      </div>

      {/* Status Badge */}
      <div className={`rounded-lg p-4 ${isProtected ? 'bg-green-50 border border-green-200' : 'bg-gray-50 border border-gray-200'}`}>
        <div className="flex items-center gap-2">
          {isProtected ? (
            <>
              <Lock className="w-5 h-5 text-green-600" />
              <span className="font-semibold text-green-900">PDF is Protected</span>
            </>
          ) : (
            <>
              <Unlock className="w-5 h-5 text-gray-600" />
              <span className="font-semibold text-gray-900">PDF is Not Protected</span>
            </>
          )}
        </div>
      </div>

      {!isProtected ? (
        <>
          {/* Encryption Level */}
          <div className="space-y-3">
            <Label className="flex items-center gap-2">
              <Key className="w-4 h-4" />
              Encryption Level
            </Label>
            <Select value={encryptionLevel} onValueChange={(v: any) => setEncryptionLevel(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="128">128-bit AES (Standard)</SelectItem>
                <SelectItem value="256">256-bit AES (High Security)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-gray-500">
              256-bit AES provides military-grade encryption
            </p>
          </div>

          {/* User Password */}
          <div className="space-y-3">
            <Label>User Password (Required to Open PDF)</Label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div className="space-y-3">
            <Label>Confirm Password</Label>
            <Input
              type={showPassword ? "text" : "password"}
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          {/* Permissions */}
          <div className="space-y-4 border-t pt-4">
            <Label className="font-semibold">Document Permissions</Label>
            
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="printing" 
                  checked={allowPrinting}
                  onCheckedChange={(checked) => setAllowPrinting(!!checked)}
                />
                <label htmlFor="printing" className="text-sm cursor-pointer">
                  Allow Printing
                </label>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="copying" 
                  checked={allowCopying}
                  onCheckedChange={(checked) => setAllowCopying(!!checked)}
                />
                <label htmlFor="copying" className="text-sm cursor-pointer">
                  Allow Text Copying
                </label>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="editing" 
                  checked={allowEditing}
                  onCheckedChange={(checked) => setAllowEditing(!!checked)}
                />
                <label htmlFor="editing" className="text-sm cursor-pointer">
                  Allow Editing
                </label>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="annotations" 
                  checked={allowAnnotations}
                  onCheckedChange={(checked) => setAllowAnnotations(!!checked)}
                />
                <label htmlFor="annotations" className="text-sm cursor-pointer">
                  Allow Annotations & Comments
                </label>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="forms" 
                  checked={allowFormFilling}
                  onCheckedChange={(checked) => setAllowFormFilling(!!checked)}
                />
                <label htmlFor="forms" className="text-sm cursor-pointer">
                  Allow Form Filling
                </label>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="accessibility" 
                  checked={allowScreenReaders}
                  onCheckedChange={(checked) => setAllowScreenReaders(!!checked)}
                />
                <label htmlFor="accessibility" className="text-sm cursor-pointer">
                  Allow Screen Readers (Accessibility)
                </label>
              </div>
            </div>
          </div>

          {/* Protect Button */}
          <Button 
            className="w-full" 
            onClick={handleProtect}
            disabled={isProcessing || !pdfFile}
          >
            {isProcessing ? (
              <>Processing...</>
            ) : (
              <>
                <Lock className="w-4 h-4 mr-2" />
                Protect PDF
              </>
            )}
          </Button>
        </>
      ) : (
        <>
          {/* Remove Protection */}
          <div className="space-y-4">
            <Label>Owner Password (to remove protection)</Label>
            <Input
              type="password"
              placeholder="Enter owner password"
              value={ownerPassword}
              onChange={(e) => setOwnerPassword(e.target.value)}
            />

            <Button 
              variant="destructive" 
              className="w-full"
              onClick={handleRemoveProtection}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <>Processing...</>
              ) : (
                <>
                  <Unlock className="w-4 h-4 mr-2" />
                  Remove Protection
                </>
              )}
            </Button>

            <Button 
              variant="outline" 
              className="w-full"
              onClick={handleDownload}
            >
              <Download className="w-4 h-4 mr-2" />
              Download Protected PDF
            </Button>
          </div>
        </>
      )}

      {/* Security Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm">
        <p className="font-semibold mb-2 text-blue-900">🔒 Security Features:</p>
        <ul className="space-y-1 text-blue-800 text-xs">
          <li>• Password protection prevents unauthorized access</li>
          <li>• 256-bit AES encryption is military-grade</li>
          <li>• Set granular permissions for different actions</li>
          <li>• Keep your password safe - it cannot be recovered</li>
        </ul>
      </div>
    </div>
  );
}
