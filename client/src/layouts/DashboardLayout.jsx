import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/layout/Navbar.jsx';
import Sidebar from '../components/layout/Sidebar.jsx';

const ROUTE_TITLES = [
  { prefix: '/dashboard', title: 'Operational Dashboard' },
  { prefix: '/incidents/', title: 'Incident Details & Timeline' },
  { prefix: '/incidents', title: 'Incident Management' },
  { prefix: '/services/', title: 'Microservice Details' },
  { prefix: '/services', title: 'Microservice Registry' },
  { prefix: '/postmortems/', title: 'Post-Mortem Report' },
  { prefix: '/postmortems', title: 'Post-Mortem Reports' },
  { prefix: '/users', title: 'User & Role Management' },
];

const resolvePageTitle = (pathname) => {
  const match = ROUTE_TITLES.find((item) => pathname.startsWith(item.prefix));
  return match ? match.title : 'Cloud Incident & Post-Mortem Tracker';
};

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          title={resolvePageTitle(pathname)}
          onMenuToggle={() => setSidebarOpen((prev) => !prev)}
        />
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
