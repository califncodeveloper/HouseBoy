import React from 'react';
import {
  Settings as SettingsIcon,
  Shield,
  Bell,
  Database,
  Building,
  CheckCircle2,
  Clock,
  Sparkles,
  Info,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export const SettingsPage: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold font-heading text-[#182230]">Platform Settings</h1>
          <p className="text-sm text-[#64748B]">
            Operational configuration, marketplace parameters, and production environment status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="success" className="px-3 py-1 text-xs font-semibold gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Production Ready
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Marketplace Defaults */}
        <Card className="border-[#E1E5EA] shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-[#EEF3FD] text-[#1746A2]">
                <Building className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base text-[#182230]">Marketplace Parameters</CardTitle>
                <CardDescription className="text-xs text-[#64748B]">
                  Currency, service zones, and scheduling rules
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-2">
            <div className="flex items-center justify-between py-2 border-b border-[#F1F5F9] text-sm">
              <span className="text-[#64748B]">Default Currency</span>
              <span className="font-semibold text-[#182230]">INR (₹)</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#F1F5F9] text-sm">
              <span className="text-[#64748B]">Timezone</span>
              <span className="font-semibold text-[#182230]">Asia/Kolkata (IST, UTC+5:30)</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#F1F5F9] text-sm">
              <span className="text-[#64748B]">Default Booking Window</span>
              <span className="font-semibold text-[#182230]">14 Days Ahead</span>
            </div>
            <div className="flex items-center justify-between py-2 text-sm">
              <span className="text-[#64748B]">Worker Offer Timeout</span>
              <span className="font-semibold text-[#FF8A24]">15 Minutes Expiry</span>
            </div>
          </CardContent>
        </Card>

        {/* Security & Access */}
        <Card className="border-[#E1E5EA] shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-700">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base text-[#182230]">Security & Verification</CardTitle>
                <CardDescription className="text-xs text-[#64748B]">
                  Identity checks and worker compliance protocols
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-2">
            <div className="flex items-center justify-between py-2 border-b border-[#F1F5F9] text-sm">
              <span className="text-[#64748B]">Worker KYC Approval</span>
              <Badge variant="outline" className="text-emerald-700 bg-emerald-50 border-emerald-200">
                Mandatory Manual Audit
              </Badge>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#F1F5F9] text-sm">
              <span className="text-[#64748B]">Authentication Provider</span>
              <span className="font-semibold text-[#182230]">Firebase Auth + Backend JWT</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#F1F5F9] text-sm">
              <span className="text-[#64748B]">Role Segregation</span>
              <span className="font-semibold text-[#182230]">Customer, Worker & Admin RBAC</span>
            </div>
            <div className="flex items-center justify-between py-2 text-sm">
              <span className="text-[#64748B]">Audit Logging</span>
              <span className="font-semibold text-emerald-700">Active</span>
            </div>
          </CardContent>
        </Card>

        {/* Notification Webhooks */}
        <Card className="border-[#E1E5EA] shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-amber-50 text-amber-700">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base text-[#182230]">Notification Channels</CardTitle>
                <CardDescription className="text-xs text-[#64748B]">
                  System alert and booking update delivery
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-2">
            <div className="flex items-center justify-between py-2 border-b border-[#F1F5F9] text-sm">
              <span className="text-[#64748B]">In-App Notification Dispatch</span>
              <Badge variant="outline" className="text-emerald-700 bg-emerald-50 border-emerald-200">
                Enabled
              </Badge>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#F1F5F9] text-sm">
              <span className="text-[#64748B]">FCM Push Notifications</span>
              <Badge variant="outline" className="text-emerald-700 bg-emerald-50 border-emerald-200">
                Configured
              </Badge>
            </div>
            <div className="flex items-center justify-between py-2 text-sm">
              <span className="text-[#64748B]">Customer Booking Confirmations</span>
              <span className="font-semibold text-[#182230]">Real-Time Sync</span>
            </div>
          </CardContent>
        </Card>

        {/* Infrastructure & Build */}
        <Card className="border-[#E1E5EA] shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-indigo-50 text-indigo-700">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base text-[#182230]">Deployment & Database</CardTitle>
                <CardDescription className="text-xs text-[#64748B]">
                  Live backend connection & zero-cost deployment tier
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-2">
            <div className="flex items-center justify-between py-2 border-b border-[#F1F5F9] text-sm">
              <span className="text-[#64748B]">Database</span>
              <span className="font-semibold text-[#182230]">PostgreSQL + Prisma ORM</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#F1F5F9] text-sm">
              <span className="text-[#64748B]">Admin Hosting</span>
              <span className="font-semibold text-[#182230]">Firebase Hosting</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#F1F5F9] text-sm">
              <span className="text-[#64748B]">API Deployment</span>
              <span className="font-semibold text-[#182230]">Render / Node.js Engine</span>
            </div>
            <div className="flex items-center justify-between py-2 text-sm">
              <span className="text-[#64748B]">Payment Integration</span>
              <Badge variant="outline" className="text-amber-800 bg-amber-50 border-amber-300">
                Simulated Sandbox (Zero-Cost Safe)
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
