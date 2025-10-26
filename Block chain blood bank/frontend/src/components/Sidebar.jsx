import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Database, 
  Users, 
  Shield, 
  Settings,
  Activity,
  Droplets,
  Heart
} from 'lucide-react';

const Sidebar = () => {
  const location = useLocation();

  const menuItems = [
    {
      name: 'Dashboard',
      path: '/dashboard',
      icon: LayoutDashboard
    },
    {
      name: 'Data Import',
      path: '/import',
      icon: Database
    },
    {
      name: 'Donor Management',
      path: '/donors',
      icon: Users
    },
    {
      name: 'Blockchain',
      path: '/blockchain',
      icon: Shield
    }
  ];

  return (
    <div className="w-64 bg-white shadow-lg">
      <div className="p-6">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-red-100 rounded-lg">
            <Heart className="h-6 w-6 text-red-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Blood Bank</h1>
            <p className="text-sm text-gray-500">Management System</p>
          </div>
        </div>
      </div>

      <nav className="mt-6">
        <div className="px-3 space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            
            return (
              <Link
                key={item.name}
                to={item.path}
                className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  isActive
                    ? 'bg-red-100 text-red-700 border-r-2 border-red-500'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                <Icon className="h-5 w-5 mr-3" />
                {item.name}
              </Link>
            );
          })}
        </div>

        <div className="mt-8 px-3">
          <div className="p-3 bg-blue-50 rounded-lg">
            <div className="flex items-center">
              <Activity className="h-4 w-4 text-blue-600 mr-2" />
              <span className="text-sm font-medium text-blue-900">System Status</span>
            </div>
            <div className="mt-2 flex items-center">
              <div className="h-2 w-2 bg-green-500 rounded-full mr-2"></div>
              <span className="text-xs text-green-700">Online</span>
            </div>
          </div>
        </div>

        <div className="mt-8 px-3">
          <div className="p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center">
              <Droplets className="h-4 w-4 text-gray-600 mr-2" />
              <span className="text-sm font-medium text-gray-900">Quick Stats</span>
            </div>
            <div className="mt-2 space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-gray-600">Donors</span>
                <span className="font-medium">-</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-600">Donations</span>
                <span className="font-medium">-</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-600">Requests</span>
                <span className="font-medium">-</span>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <div className="absolute bottom-0 w-64 p-4 border-t">
        <div className="flex items-center space-x-3">
          <div className="h-8 w-8 bg-gray-300 rounded-full flex items-center justify-center">
            <Settings className="h-4 w-4 text-gray-600" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900">Admin User</p>
            <p className="text-xs text-gray-500">System Administrator</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
