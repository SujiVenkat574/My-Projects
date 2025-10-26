import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Link, 
  Shield, 
  Database, 
  Activity, 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Droplets,
  Calendar,
  MapPin
} from 'lucide-react';

const BlockchainIntegration = () => {
  const [blockchainStatus, setBlockchainStatus] = useState(null);
  const [bloodUnits, setBloodUnits] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState(null);
  const [selectedBloodUnit, setSelectedBloodUnit] = useState(null);
  const [reservationData, setReservationData] = useState({
    hospitalId: '',
    hospitalName: ''
  });

  useEffect(() => {
    fetchBlockchainStatus();
    fetchBloodUnits();
  }, []);

  const fetchBlockchainStatus = async () => {
    try {
      const response = await fetch('/api/blockchain/status');
      const result = await response.json();
      
      if (result.success) {
        setBlockchainStatus(result.data);
      }
    } catch (error) {
      console.error('Error fetching blockchain status:', error);
    }
  };

  const fetchBloodUnits = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/blockchain/blood-units');
      const result = await response.json();
      
      if (result.success) {
        setBloodUnits(result.data);
      }
    } catch (error) {
      console.error('Error fetching blood units:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    try {
      setLoading(true);
      setSyncStatus({ type: 'info', message: 'Syncing with blockchain...' });
      
      const response = await fetch('/api/blockchain/sync', {
        method: 'POST'
      });
      
      const result = await response.json();
      
      if (result.success) {
        setSyncStatus({
          type: 'success',
          message: `Sync completed! ${result.data.synced} records synced.`
        });
        fetchBloodUnits();
      } else {
        setSyncStatus({
          type: 'error',
          message: result.message || 'Sync failed'
        });
      }
    } catch (error) {
      setSyncStatus({
        type: 'error',
        message: 'Sync failed: ' + error.message
      });
    } finally {
      setLoading(false);
    }
  };

  const handleReserveBloodUnit = async (bloodUnitId) => {
    if (!reservationData.hospitalId || !reservationData.hospitalName) {
      alert('Please fill in hospital details');
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`/api/blockchain/blood-units/${bloodUnitId}/reserve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(reservationData)
      });

      const result = await response.json();
      
      if (result.success) {
        alert('Blood unit reserved successfully!');
        fetchBloodUnits();
        setReservationData({ hospitalId: '', hospitalName: '' });
      } else {
        alert('Failed to reserve blood unit: ' + result.message);
      }
    } catch (error) {
      alert('Error reserving blood unit: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUseBloodUnit = async (bloodUnitId) => {
    if (window.confirm('Are you sure you want to mark this blood unit as used?')) {
      try {
        setLoading(true);
        const response = await fetch(`/api/blockchain/blood-units/${bloodUnitId}/use`, {
          method: 'POST'
        });

        const result = await response.json();
        
        if (result.success) {
          alert('Blood unit marked as used!');
          fetchBloodUnits();
        } else {
          alert('Failed to mark blood unit as used: ' + result.message);
        }
      } catch (error) {
        alert('Error marking blood unit as used: ' + error.message);
      } finally {
        setLoading(false);
      }
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Available':
        return 'bg-green-100 text-green-800';
      case 'Reserved':
        return 'bg-yellow-100 text-yellow-800';
      case 'Transfused':
        return 'bg-blue-100 text-blue-800';
      case 'Expired':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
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

  const getStatusColorClass = (type) => {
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
        <h1 className="text-3xl font-bold flex items-center">
          <Shield className="h-8 w-8 mr-3" />
          Blockchain Integration
        </h1>
        <div className="flex space-x-2">
          <Button onClick={fetchBloodUnits} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={handleSync} disabled={loading}>
            <Database className="h-4 w-4 mr-2" />
            Sync with Blockchain
          </Button>
        </div>
      </div>

      {/* Blockchain Status */}
      {blockchainStatus && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Activity className="h-5 w-5 mr-2" />
              Blockchain Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="text-center p-4 border rounded-lg">
                <h3 className="font-semibold">Channel</h3>
                <p className="text-lg font-bold text-blue-600">{blockchainStatus.channel}</p>
              </div>
              <div className="text-center p-4 border rounded-lg">
                <h3 className="font-semibold">Chaincode</h3>
                <p className="text-lg font-bold text-green-600">{blockchainStatus.chaincode}</p>
              </div>
              <div className="text-center p-4 border rounded-lg">
                <h3 className="font-semibold">Organizations</h3>
                <p className="text-lg font-bold text-purple-600">{blockchainStatus.organizations.length}</p>
              </div>
              <div className="text-center p-4 border rounded-lg">
                <h3 className="font-semibold">Status</h3>
                <Badge variant="outline" className="text-green-600">
                  {blockchainStatus.status}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Sync Status */}
      {syncStatus && (
        <Alert className={getStatusColorClass(syncStatus.type)}>
          <div className="flex items-center">
            {getStatusIcon(syncStatus.type)}
            <AlertDescription className="ml-2">
              {syncStatus.message}
            </AlertDescription>
          </div>
        </Alert>
      )}

      <Tabs defaultValue="blood-units" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="blood-units">Blood Units</TabsTrigger>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="operations">Operations</TabsTrigger>
        </TabsList>

        <TabsContent value="blood-units" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Blood Units on Blockchain</span>
                <Badge variant="outline">
                  {bloodUnits.length} Total
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center h-32">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="mt-2 text-gray-600">Loading blood units...</p>
                  </div>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID</TableHead>
                      <TableHead>Blood Type</TableHead>
                      <TableHead>Donor</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bloodUnits.map((unit) => (
                      <TableRow key={unit.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{unit.id}</p>
                            <p className="text-sm text-gray-500">
                              {unit.units} units
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className="bg-red-100 text-red-800">
                            {unit.bloodType}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{unit.donorId}</p>
                            <p className="text-sm text-gray-500">
                              {unit.bloodBankId}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={getStatusColor(unit.status)}>
                            {unit.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center text-sm">
                            <MapPin className="h-3 w-3 mr-1" />
                            {unit.location}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex space-x-2">
                            {unit.status === 'Available' && (
                              <Button
                                size="sm"
                                onClick={() => setSelectedBloodUnit(unit)}
                              >
                                Reserve
                              </Button>
                            )}
                            {unit.status === 'Reserved' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleUseBloodUnit(unit.id)}
                              >
                                Mark Used
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                // View details
                                console.log('View details for:', unit.id);
                              }}
                            >
                              <ExternalLink className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Transaction History</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-gray-500">
                <Activity className="h-12 w-12 mx-auto mb-4" />
                <p>Transaction history will be displayed here</p>
                <p className="text-sm">This feature is under development</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="operations" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Blockchain Operations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 border rounded-lg">
                  <h3 className="font-semibold mb-2">Sync Operations</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Synchronize MongoDB data with the blockchain network
                  </p>
                  <Button onClick={handleSync} disabled={loading} className="w-full">
                    <Database className="h-4 w-4 mr-2" />
                    Sync All Data
                  </Button>
                </div>

                <div className="p-4 border rounded-lg">
                  <h3 className="font-semibold mb-2">Health Check</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Check blockchain network connectivity and status
                  </p>
                  <Button onClick={fetchBlockchainStatus} className="w-full">
                    <Activity className="h-4 w-4 mr-2" />
                    Check Status
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Reservation Dialog */}
      {selectedBloodUnit && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Reserve Blood Unit</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Blood Unit ID</Label>
                <p className="font-medium">{selectedBloodUnit.id}</p>
              </div>
              
              <div>
                <Label htmlFor="hospitalId">Hospital ID</Label>
                <Input
                  id="hospitalId"
                  value={reservationData.hospitalId}
                  onChange={(e) => setReservationData(prev => ({ ...prev, hospitalId: e.target.value }))}
                  placeholder="Enter hospital ID"
                />
              </div>
              
              <div>
                <Label htmlFor="hospitalName">Hospital Name</Label>
                <Input
                  id="hospitalName"
                  value={reservationData.hospitalName}
                  onChange={(e) => setReservationData(prev => ({ ...prev, hospitalName: e.target.value }))}
                  placeholder="Enter hospital name"
                />
              </div>

              <div className="flex justify-end space-x-2">
                <Button
                  variant="outline"
                  onClick={() => setSelectedBloodUnit(null)}
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => handleReserveBloodUnit(selectedBloodUnit.id)}
                  disabled={loading}
                >
                  Reserve
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default BlockchainIntegration;
