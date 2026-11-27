import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { ShieldCheck, AlertCircle } from 'lucide-react';
import { UserRole, UserStatus, type ApiResponse, type User } from '@house-boy/shared';
import { loginSchema, LoginFormData } from '../schemas/login.schema';
import { useAuthStore } from '@/store/auth.store';
import { auth } from '@/lib/firebase';
import { apiClient } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';

interface AuthMePayload {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  status: UserStatus;
  roles: UserRole[];
  createdAt?: string;
  updatedAt?: string;
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuthStore();
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: true,
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    setAuthError(null);
    try {
      const credential = await signInWithEmailAndPassword(auth, data.email, data.password);
      const idToken = await credential.user.getIdToken();

      const meRes = await apiClient.get<ApiResponse<AuthMePayload>>('/auth/me', {
        headers: { Authorization: `Bearer ${idToken}` },
      });

      const profile = meRes.data.data;
      if (!profile || !profile.roles?.includes(UserRole.ADMIN)) {
        await signOut(auth);
        setAuthError('Access denied: Administrator privileges are required.');
        return;
      }

      if (profile.status !== UserStatus.ACTIVE) {
        await signOut(auth);
        setAuthError('Your administrator account is not active.');
        return;
      }

      const adminUser: User = {
        id: profile.id,
        email: profile.email,
        fullName: profile.fullName,
        phone: profile.phone ?? undefined,
        role: UserRole.ADMIN,
        status: profile.status,
        createdAt: profile.createdAt ?? new Date().toISOString(),
        updatedAt: profile.updatedAt ?? new Date().toISOString(),
      };

      login(idToken, adminUser);
      navigate('/bookings');
    } catch (err: unknown) {
      const errorObj = err as {
        code?: string;
        response?: { status?: number; data?: { message?: string; error?: { message?: string } } };
        message?: string;
      };
      if (errorObj.response?.status === 403) {
        setAuthError('Access denied: Administrator privileges are required.');
      } else if (errorObj.response?.status === 401) {
        setAuthError('Invalid or expired session. Please verify your credentials.');
      } else {
        setAuthError(
          errorObj.response?.data?.error?.message ||
            errorObj.response?.data?.message ||
            errorObj.message ||
            'Unable to sign in. Please check your credentials.'
        );
      }
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F9FA] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <img
            src="/brand/house-boy-horizontal.svg"
            alt="House Boy"
            className="h-14 w-auto mb-3"
          />
          <h2 className="text-xl font-bold font-heading text-[#182230]">
            Admin Control Center
          </h2>
          <p className="text-sm text-[#64748B]">
            Sign in with your administrator account to manage platform operations
          </p>
        </div>

        <Card className="border-[#E1E5EA] shadow-md bg-white">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-lg">Sign In</CardTitle>
            <CardDescription>
              Enter administrator credentials to access dashboard
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {authError && (
                <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#182230]">Email Address</label>
                <Input
                  type="email"
                  placeholder="admin@houseboy.com"
                  {...register('email')}
                  className={errors.email ? 'border-red-500' : ''}
                />
                {errors.email && (
                  <p className="text-xs text-red-500">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#182230]">Password</label>
                <Input
                  type="password"
                  placeholder="••••••••"
                  {...register('password')}
                  className={errors.password ? 'border-red-500' : ''}
                />
                {errors.password && (
                  <p className="text-xs text-red-500">{errors.password.message}</p>
                )}
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#1746A2] hover:bg-[#123680] text-white font-medium h-10 mt-2"
              >
                <ShieldCheck className="mr-2 h-4 w-4" />
                {isSubmitting ? 'Signing In...' : 'Sign In to Dashboard'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-[#64748B]">
          House Boy &copy; {new Date().getFullYear()} — Authorized Admin Personnel Only.
        </p>
      </div>
    </div>
  );
};
