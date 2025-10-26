import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Upload, Download, Database, CheckCircle, XCircle, AlertCircle } from 'lucide-react';

const DataImport = () => {
  const [importStatus, setImportStatus] = useState(null);
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedFiles, setSelectedFiles] = useState({
    donors: null,
    donations: null,
    requests: null
  });

  const handleFileSelect = (type, file) => {
    if (file && file.type === 'text/csv') {
      setSelectedFiles(prev => ({
        ...prev,
        [type]: file
      }));
    } else {
      alert('Please select a valid CSV file');
    }
  };

  const handleImport = async (importType) => {
    setIsImporting(true);
    setProgress(0);
    setImportStatus(null);

    try {
      let endpoint = '';
      let formData = new FormData();

      if (importType === 'upload') {
        endpoint = '/api/import/upload';
        
        if (selectedFiles.donors) formData.append('donors', selectedFiles.donors);
        if (selectedFiles.donations) formData.append('donations', selectedFiles.donations);
        if (selectedFiles.requests) formData.append('requests', selectedFiles.requests);
      } else {
        endpoint = '/api/import/local';
        formData.append('datasetPath', './Project_datasets');
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        body: importType === 'upload' ? formData : JSON.stringify({ datasetPath: './Project_datasets' }),
        headers: importType === 'upload' ? {} : { 'Content-Type': 'application/json' }
      });

      const result = await response.json();

      if (result.success) {
        setImportStatus({
          type: 'success',
          message: 'Dataset imported successfully!',
          stats: result.stats
        });
        setProgress(100);
      } else {
        setImportStatus({
          type: 'error',
          message: result.message || 'Import failed',
          details: result.error
        });
      }
    } catch (error) {
      setImportStatus({
        type: 'error',
        message: 'Import failed',
        details: error.message
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleValidate = async () => {
    setIsImporting(true);
    setImportStatus(null);

    try {
      const formData = new FormData();
      if (selectedFiles.donors) formData.append('donors', selectedFiles.donors);
      if (selectedFiles.donations) formData.append('donations', selectedFiles.donations);
      if (selectedFiles.requests) formData.append('requests', selectedFiles.requests);

      const response = await fetch('/api/import/validate', {
        method: 'POST',
        body: formData
      });

      const result = await response.json();

      if (result.success) {
        setImportStatus({
          type: 'info',
          message: 'Dataset validation completed',
          results: result.results
        });
      } else {
        setImportStatus({
          type: 'error',
          message: result.message || 'Validation failed'
        });
      }
    } catch (error) {
      setImportStatus({
        type: 'error',
        message: 'Validation failed',
        details: error.message
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleClearData = async () => {
    if (window.confirm('Are you sure you want to clear all data? This action cannot be undone.')) {
      try {
        const response = await fetch('/api/import/clear', {
          method: 'DELETE'
        });

        const result = await response.json();

        if (result.success) {
          setImportStatus({
            type: 'success',
            message: 'All data cleared successfully'
          });
        } else {
          setImportStatus({
            type: 'error',
            message: result.message || 'Failed to clear data'
          });
        }
      } catch (error) {
        setImportStatus({
          type: 'error',
          message: 'Failed to clear data',
          details: error.message
        });
      }
    }
  };

  const getStatusIcon = (type) => {
    switch (type) {
      case 'success':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'error':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'info':
        return <AlertCircle className="h-5 w-5 text-blue-500" />;
      default:
        return null;
    }
  };

  const getStatusColor = (type) => {
    switch (type) {
      case 'success':
        return 'border-green-200 bg-green-50';
      case 'error':
        return 'border-red-200 bg-red-50';
      case 'info':
        return 'border-blue-200 bg-blue-50';
      default:
        return '';
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Data Import & Management</h1>
        <div className="flex space-x-2">
          <Button
            variant="outline"
            onClick={() => window.location.reload()}
            disabled={isImporting}
          >
            <Database className="h-4 w-4 mr-2" />
            Refresh Status
          </Button>
        </div>
      </div>

      <Tabs defaultValue="import" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="import">Import Data</TabsTrigger>
          <TabsTrigger value="upload">Upload Files</TabsTrigger>
          <TabsTrigger value="status">System Status</TabsTrigger>
        </TabsList>

        <TabsContent value="import" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Database className="h-5 w-5 mr-2" />
                Import from Local Dataset
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-gray-600">
                Import data from the local Project_datasets directory. This will process all CSV files
                and populate the MongoDB database.
              </p>
              
              <div className="flex space-x-4">
                <Button
                  onClick={() => handleImport('local')}
                  disabled={isImporting}
                  className="flex-1"
                >
                  {isImporting ? 'Importing...' : 'Import Dataset'}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleClearData}
                  disabled={isImporting}
                >
                  Clear All Data
                </Button>
              </div>

              {isImporting && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Import Progress</span>
                    <span>{progress}%</span>
                  </div>
                  <Progress value={progress} className="w-full" />
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="upload" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Upload className="h-5 w-5 mr-2" />
                Upload CSV Files
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="donors-file">Donors CSV</Label>
                  <Input
                    id="donors-file"
                    type="file"
                    accept=".csv"
                    onChange={(e) => handleFileSelect('donors', e.target.files[0])}
                  />
                  {selectedFiles.donors && (
                    <p className="text-sm text-green-600">
                      ✓ {selectedFiles.donors.name}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="donations-file">Donations CSV</Label>
                  <Input
                    id="donations-file"
                    type="file"
                    accept=".csv"
                    onChange={(e) => handleFileSelect('donations', e.target.files[0])}
                  />
                  {selectedFiles.donations && (
                    <p className="text-sm text-green-600">
                      ✓ {selectedFiles.donations.name}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="requests-file">Requests CSV</Label>
                  <Input
                    id="requests-file"
                    type="file"
                    accept=".csv"
                    onChange={(e) => handleFileSelect('requests', e.target.files[0])}
                  />
                  {selectedFiles.requests && (
                    <p className="text-sm text-green-600">
                      ✓ {selectedFiles.requests.name}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex space-x-4">
                <Button
                  onClick={handleValidate}
                  disabled={isImporting || !Object.values(selectedFiles).some(f => f)}
                  variant="outline"
                >
                  Validate Files
                </Button>
                <Button
                  onClick={() => handleImport('upload')}
                  disabled={isImporting || !Object.values(selectedFiles).some(f => f)}
                >
                  {isImporting ? 'Importing...' : 'Import Files'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="status" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Database className="h-5 w-5 mr-2" />
                System Status
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center p-4 border rounded-lg">
                  <h3 className="font-semibold">Donors</h3>
                  <p className="text-2xl font-bold text-blue-600">-</p>
                  <p className="text-sm text-gray-500">Total registered</p>
                </div>
                <div className="text-center p-4 border rounded-lg">
                  <h3 className="font-semibold">Donations</h3>
                  <p className="text-2xl font-bold text-green-600">-</p>
                  <p className="text-sm text-gray-500">Blood units</p>
                </div>
                <div className="text-center p-4 border rounded-lg">
                  <h3 className="font-semibold">Requests</h3>
                  <p className="text-2xl font-bold text-orange-600">-</p>
                  <p className="text-sm text-gray-500">Pending requests</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {importStatus && (
        <Alert className={getStatusColor(importStatus.type)}>
          <div className="flex items-center">
            {getStatusIcon(importStatus.type)}
            <AlertDescription className="ml-2">
              <div>
                <p className="font-medium">{importStatus.message}</p>
                {importStatus.details && (
                  <p className="text-sm mt-1">{importStatus.details}</p>
                )}
                {importStatus.stats && (
                  <div className="mt-2 text-sm">
                    <p>Donors: {importStatus.stats.donors?.created || 0} created</p>
                    <p>Donations: {importStatus.stats.donations?.created || 0} created</p>
                    <p>Requests: {importStatus.stats.requests?.created || 0} created</p>
                  </div>
                )}
              </div>
            </AlertDescription>
          </div>
        </Alert>
      )}
    </div>
  );
};

export default DataImport;
