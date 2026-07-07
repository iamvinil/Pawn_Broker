'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, PlusCircle, List, BarChart2 } from 'lucide-react';
import { UserButton } from '@clerk/nextjs';

const navItems = [
  { href: '/loans',      label: 'Loans',      icon: List },
  { href: '/loans/new',  label: 'New Loan',   icon: PlusCircle },
  { href: '/daybook',    label: 'Day Book',   icon: BarChart2 },
];

export default function Navbar() {
  const pathname = usePathname();

  // Highlight brand or hide nav when on sign-in or sign-up page
  const isAuthPage = pathname?.startsWith('/sign-in') || pathname?.startsWith('/sign-up');

  return (
    <nav className="bg-blue-800 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2 font-bold text-lg tracking-tight">
          <BookOpen size={22} />
          <span>PawnBroker</span>
        </Link>

        {!isAuthPage && (
          <div className="flex items-center gap-4">
            {/* Nav Links */}
            <div className="flex items-center gap-1">
              {navItems.map(({ href, label, icon: Icon }) => {
                const active = pathname === href || (href !== '/loans' && pathname?.startsWith(href));
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      active
                        ? 'bg-white text-blue-800'
                        : 'text-blue-100 hover:bg-blue-700'
                    }`}
                  >
                    <Icon size={16} />
                    <span className="hidden md:inline">{label}</span>
                  </Link>
                );
              })}
            </div>

            {/* Profile */}
            <div className="flex items-center border-l border-blue-700 pl-4 h-6">
              <UserButton />
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
