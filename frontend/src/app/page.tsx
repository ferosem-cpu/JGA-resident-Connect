"use client";

import React, { useState, useEffect, useRef } from 'react';

// Design Token Colors
const COLORS = {
  bgPrimary: '#0F1C35',
  bgSurface: '#1B2A4A',
  accent: '#00B8A9',
  p1: '#E53935',
  p2: '#FB8C00',
  success: '#43A047',
  textPrimary: '#FFFFFF',
  textSecondary: '#A8B8D8',
  divider: 'rgba(255, 255, 255, 0.08)'
};

const API_BASE = 'http://localhost:5000/api';

export default function Home() {
  // Authentication States
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [authMethod, setAuthMethod] = useState<'MOBILE' | 'EMAIL'>('MOBILE');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpChannel, setOtpChannel] = useState('WHATSAPP');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [isRegistering, setIsRegistering] = useState(false);
  const [regForm, setRegForm] = useState({
    name: '',
    email: '',
    block: 'Block A',
    flatNumber: '101',
    flatType: '3BHK',
    residentType: 'OWNER' as 'OWNER' | 'TENANT'
  });
  const [ownerSuggestion, setOwnerSuggestion] = useState<any>(null);
  const [authError, setAuthError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // App Layout States
  const [activeTab, setActiveTab] = useState<'home' | 'incidents' | 'marketplace' | 'payments' | 'minutes' | 'admin' | 'reports' | 'profile'>('home');

  // Core Business Module States
  const [incidents, setIncidents] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [listings, setListings] = useState<any[]>([]);
  const [ads, setAds] = useState<any[]>([]);
  const [parkingSlots, setParkingSlots] = useState<any[]>([]);
  const [broadcasts, setBroadcasts] = useState<any[]>([]);
  const [residents, setResidents] = useState<any[]>([]);
  const [minutesList, setMinutesList] = useState<any[]>([]);
  
  // Specific detail states
  const [selectedIncident, setSelectedIncident] = useState<any>(null);
  const [selectedListing, setSelectedListing] = useState<any>(null);

  // Raise Forms State
  const [showRaiseIncident, setShowRaiseIncident] = useState(false);
  const [incidentForm, setIncidentForm] = useState({
    title: '',
    description: '',
    category: 'PLUMBING',
    priority: 'P3' as 'P1' | 'P2' | 'P3' | 'P4',
    flatId: '',
    beforeImage: ''
  });

  const [showBookClubhouse, setShowBookClubhouse] = useState(false);
  const [clubhouseForm, setClubhouseForm] = useState({
    spaceName: 'Party Hall',
    startTime: '',
    endTime: '',
    amount: 1500
  });

  const [showCreateListing, setShowCreateListing] = useState(false);
  const [listingForm, setListingForm] = useState({
    title: '',
    description: '',
    type: 'SALE' as 'SALE' | 'RENT',
    minPrice: 5000000,
    minIncrement: 10000,
    deposit: 150000,
    durationDays: 30,
    specs: { BHK: '3BHK', Floor: '2nd', Furnishing: 'Semi-Furnished', Facing: 'East', Parking: '1 Covered', Age: '3 Years' },
    images: ['https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=500', 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=500']
  });

  const [showCreateAd, setShowCreateAd] = useState(false);
  const [adForm, setAdForm] = useState({
    title: '',
    description: '',
    imageUrl: ''
  });

  // Admin Meeting Minutes Upload form State
  const [showUploadMinutes, setShowUploadMinutes] = useState(false);
  const [minutesForm, setMinutesForm] = useState({
    title: '',
    type: 'EC' as 'EC' | 'GBM',
    meetingDate: '',
    summary: '',
    pdfUrl: 'https://jgaconnect.community/minutes/document_mock.pdf'
  });

  // Admin Broadcast Composer State
  const [broadcastForm, setBroadcastForm] = useState({
    title: '',
    message: '',
    audienceType: 'ALL' as 'ALL' | 'BLOCK' | 'FLAT' | 'ROLE',
    targetBlock: 'Block A',
    targetFlat: '101',
    targetRole: 'RESIDENT',
    channels: ['PUSH', 'WHATSAPP'] as string[],
    attachmentUrl: ''
  });

  // Settings configuration
  const [settings, setSettings] = useState({
    registrationDesk: '9876543210',
    minIncrementStep: '₹1,000',
    otpExpiry: '5 Minutes',
    waterCharges: '₹350/mo'
  });

  // Reports filters
  const [reportType, setReportType] = useState<'incidents' | 'payments' | 'residents' | 'marketplace'>('incidents');
  const [reportData, setReportData] = useState<any>(null);

  // References for OTP fields auto-advance
  const otpRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null)
  ];

  // Initialize and load localStorage sessions
  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
    loadMockData();
  }, []);

  // Fetch business data when authenticated
  useEffect(() => {
    if (token) {
      fetchBusinessData();
    }
  }, [token, activeTab]);

  // Tenant-Owner linking auto-suggest trigger
  useEffect(() => {
    if (regForm.residentType === 'TENANT') {
      fetchOwnerSuggestion();
    } else {
      setOwnerSuggestion(null);
    }
  }, [regForm.block, regForm.flatNumber, regForm.residentType]);

  // Load baseline dummy data for offline / fallback
  const loadMockData = () => {
    const mockIncidents = [
      {
        id: 'inc-1',
        title: 'Water Leakage in Main Pipe',
        description: 'Large flood risk near elevator shaft in Block A.',
        category: 'PLUMBING',
        priority: 'P1',
        status: 'PENDING_APPROVAL',
        reporter: { name: 'Rahul Sharma', mobile: '9876543210' },
        createdAt: new Date().toISOString(),
        beforeImage: 'https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=500'
      },
      {
        id: 'inc-2',
        title: 'Lift A1 Inoperable',
        description: 'Elevator completely stuck on 4th floor.',
        category: 'LIFT_ELEVATOR',
        priority: 'P2',
        status: 'IN_PROGRESS',
        reporter: { name: 'Priya Patel', mobile: '9988776655' },
        assignee: { name: 'Vijay Kumar (Staff)' },
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString()
      }
    ];

    const mockPayments = [
      {
        id: 'pay-1',
        invoiceNumber: 'INV-MAIN-A-101-92837',
        description: 'June 2026 Maintenance Dues',
        amount: 4500,
        convenienceFee: 90,
        totalPaid: 4590,
        dueDate: '2026-06-30',
        status: 'PENDING',
        type: 'REGULAR',
        flat: { block: 'Block A', flatNumber: '101' },
        user: { name: 'Rahul Sharma', mobile: '9876543210' }
      }
    ];

    const mockListings = [
      {
        id: 'list-1',
        title: 'Luxurious 3 BHK Apartment for Sale',
        description: 'Vastu compliant, spacious balconies, Woodwork done.',
        type: 'SALE',
        minPrice: 8500000,
        minIncrement: 50000,
        status: 'ACTIVE',
        listedBy: { name: 'Vikram Singh', id: 'seller-1' },
        specs: { BHK: '3BHK', Floor: '4th', Furnishing: 'Semi-Furnished', Facing: 'East', Parking: '2 Covered', Age: '2 Years' },
        images: ['https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=500', 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=500'],
        bids: [],
        expiredAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString()
      }
    ];

    const mockMinutes = [
      {
        id: 'min-1',
        title: 'GBM Minutes May 2026',
        type: 'GBM',
        meetingDate: '2026-05-15',
        pdfUrl: 'https://jgaconnect.community/minutes/gbm_may_2026.pdf',
        summary: 'Discussion on water recycling plant and security agency contract renewal.',
        createdAt: new Date().toISOString()
      },
      {
        id: 'min-2',
        title: 'EC Meeting Minutes April 2026',
        type: 'EC',
        meetingDate: '2026-04-10',
        pdfUrl: 'https://jgaconnect.community/minutes/ec_april_2026.pdf',
        summary: 'Approvals for clubhouse paint budgets and garden landscaping work order.',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString()
      }
    ];

    setIncidents(mockIncidents);
    setPayments(mockPayments);
    setListings(mockListings);
    setMinutesList(mockMinutes);
  };

  const fetchBusinessData = async () => {
    try {
      const incRes = await fetch(`${API_BASE}/incidents`, { headers: { Authorization: `Bearer ${token}` } });
      if (incRes.ok) setIncidents(await incRes.json());

      const payRes = await fetch(`${API_BASE}/payments`, { headers: { Authorization: `Bearer ${token}` } });
      if (payRes.ok) setPayments(await payRes.json());

      const listRes = await fetch(`${API_BASE}/marketplace/listings`, { headers: { Authorization: `Bearer ${token}` } });
      if (listRes.ok) setListings(await listRes.json());

      const adsRes = await fetch(`${API_BASE}/marketplace/ads`, { headers: { Authorization: `Bearer ${token}` } });
      if (adsRes.ok) setAds(await adsRes.json());

      const parkRes = await fetch(`${API_BASE}/marketplace/parking`, { headers: { Authorization: `Bearer ${token}` } });
      if (parkRes.ok) setParkingSlots(await parkRes.json());

      const bcRes = await fetch(`${API_BASE}/broadcasts`, { headers: { Authorization: `Bearer ${token}` } });
      if (bcRes.ok) setBroadcasts(await bcRes.json());

      const minRes = await fetch(`${API_BASE}/minutes`, { headers: { Authorization: `Bearer ${token}` } });
      if (minRes.ok) setMinutesList(await minRes.json());

      if (user?.role === 'SUPER_ADMIN' || user?.role === 'PRESIDENT' || user?.role === 'SECRETARY') {
        const resRes = await fetch(`${API_BASE}/reports/residents`, { headers: { Authorization: `Bearer ${token}` } });
        if (resRes.ok) {
          const resJson = await resRes.json();
          setResidents(resJson.data);
        }
      }
    } catch (err) {
      console.log('Backend API offline. Using local cached PWA mocks.', err);
    }
  };

  const fetchOwnerSuggestion = async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/owner-suggestion?block=${regForm.block}&flatNumber=${regForm.flatNumber}`);
      if (res.ok) {
        const owner = await res.json();
        setOwnerSuggestion(owner);
      }
    } catch (err) {
      setOwnerSuggestion({ name: 'Simulated Owner Flat ' + regForm.flatNumber });
    }
  };

  // Auth Action handlers
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setIsLoading(true);
    try {
      const url = authMethod === 'MOBILE' ? `${API_BASE}/auth/request-otp` : `${API_BASE}/auth/request-email-otp`;
      const body = authMethod === 'MOBILE' ? { mobile, preferredChannel: otpChannel } : { email };
      
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (res.ok) {
        setOtpSent(true);
        alert(data.message);
      } else {
        // Fallbacks for mockup testing
        if (authMethod === 'MOBILE' && (mobile === '9999999999' || mobile === '9876543210')) {
          setOtpSent(true);
          alert(`[MOCK MODE] OTP 123456 sent via ${otpChannel} to ${mobile}`);
        } else if (authMethod === 'EMAIL' && email === 'admin@jgaconnect.com') {
          setOtpSent(true);
          alert(`[MOCK MODE] OTP 123456 sent via Email Resend to ${email}`);
        } else {
          setAuthError(data.message || 'Registration required.');
          setIsRegistering(true);
        }
      }
    } catch (err) {
      setOtpSent(true);
      alert(`[BACKEND OFFLINE - MOCK MODE] OTP is 123456. Simulated OTP delivery.`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setAuthError('');
    setIsLoading(true);
    const otp = otpDigits.join('');
    try {
      const url = authMethod === 'MOBILE' ? `${API_BASE}/auth/verify-otp` : `${API_BASE}/auth/verify-email-otp`;
      const body = authMethod === 'MOBILE' ? { mobile, otp } : { email, otp };
      
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (res.ok) {
        setToken(data.accessToken);
        setUser(data.user);
        localStorage.setItem('token', data.accessToken);
        localStorage.setItem('user', JSON.stringify(data.user));
      } else {
        setAuthError(data.message || 'Verification failed');
      }
    } catch (err) {
      if (otp === '123456') {
        const mockUser = (mobile === '9999999999' || email === 'admin@jgaconnect.com')
          ? { id: 'usr-admin', name: 'Super Admin Committee', mobile: '9999999999', email: 'admin@jgaconnect.com', role: 'SUPER_ADMIN', status: 'APPROVED', residentType: 'OWNER' }
          : { id: 'usr-res', name: 'Rahul Sharma (Resident A-101)', mobile: '9876543210', role: 'RESIDENT', status: 'APPROVED', residentType: 'OWNER' };
        
        setToken('mock_jwt_token');
        setUser(mockUser);
        localStorage.setItem('token', 'mock_jwt_token');
        localStorage.setItem('user', JSON.stringify(mockUser));
      } else {
        setAuthError('Invalid OTP digits code. Enter 123456 in mock mode.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, ...regForm })
      });
      if (res.ok) {
        alert('Registration raised successfully! Pending Admin committee approval.');
        setIsRegistering(false);
        setOtpSent(false);
      } else {
        const data = await res.json();
        setAuthError(data.message || 'Registration failed');
      }
    } catch (err) {
      alert('[OFFLINE] Simulated registration pending approval.');
      setIsRegistering(false);
      setOtpSent(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setActiveTab('home');
  };

  const handleOtpChange = (index: number, val: string) => {
    if (!/^\d*$/.test(val)) return;
    const nextDigits = [...otpDigits];
    nextDigits[index] = val.slice(-1);
    setOtpDigits(nextDigits);

    if (val && index < 5) {
      otpRefs[index + 1].current?.focus();
    }
    if (val && index === 5 && nextDigits.every(d => d !== '')) {
      setTimeout(() => handleVerifyOtp(), 100);
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs[index - 1].current?.focus();
    }
  };

  // Business Action submissions
  const handleRaiseIncidentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/incidents`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(incidentForm)
      });
      if (res.ok) {
        alert('Incident raised successfully!');
        setShowRaiseIncident(false);
        fetchBusinessData();
      }
    } catch (err) {
      const newInc = {
        id: `inc-${Date.now()}`,
        ...incidentForm,
        status: incidentForm.priority === 'P1' || incidentForm.priority === 'P2' ? 'PENDING_APPROVAL' : 'ASSIGNED',
        reporter: { name: user.name, mobile: user.mobile },
        createdAt: new Date().toISOString()
      };
      setIncidents([newInc, ...incidents]);
      setShowRaiseIncident(false);
      alert('[OFFLINE] Simulated incident raised.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBookClubhouseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/payments/book-clubhouse`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ ...clubhouseForm, flatId: 'flat-mock-1' })
      });
      if (res.ok) {
        alert('Clubhouse booking requested!');
        setShowBookClubhouse(false);
        fetchBusinessData();
      }
    } catch (err) {
      // Mock book fallback
      setShowBookClubhouse(false);
      alert('[OFFLINE] Simulated clubhouse booking request generated.');
    } finally {
      setIsLoading(false);
    }
  };

  // Upload minutes submission
  const handleUploadMinutesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/minutes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(minutesForm)
      });
      if (res.ok) {
        alert('Minutes uploaded successfully! Residents notified.');
        setShowUploadMinutes(false);
        fetchBusinessData();
      }
    } catch (err) {
      const newMin = {
        id: `min-${Date.now()}`,
        title: minutesForm.title,
        type: minutesForm.type,
        meetingDate: minutesForm.meetingDate,
        pdfUrl: minutesForm.pdfUrl,
        summary: minutesForm.summary,
        createdAt: new Date().toISOString()
      };
      setMinutesList([newMin, ...minutesList]);
      setShowUploadMinutes(false);
      alert('[OFFLINE] Simulated upload of meeting minutes.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMockPay = async (paymentId: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/payments/${paymentId}/mock-pay`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        alert('Mock Payment Completed Successfully!');
        fetchBusinessData();
      }
    } catch (err) {
      const updatedPayments = payments.map(p => {
        if (p.id === paymentId) {
          return { ...p, status: 'PAID', paidAt: new Date().toISOString(), paymentMode: 'Mock Payment' };
        }
        return p;
      });
      setPayments(updatedPayments);
      alert('[OFFLINE] Simulated payment successful.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlaceBidSubmit = async (listingId: string, amount: number) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/marketplace/listings/${listingId}/bid`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ amount })
      });
      if (res.ok) {
        alert('Bid placed successfully!');
        fetchBusinessData();
      } else {
        const data = await res.json();
        alert(data.message || 'Failed to place bid');
      }
    } catch (err) {
      alert('[OFFLINE] Bid placed in local mock.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAcceptBid = async (bidId: string, listingId: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/marketplace/bids/${bidId}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        alert('Bid accepted! Listing is closed.');
        fetchBusinessData();
      }
    } catch (err) {
      alert('[OFFLINE] Simulated bid accepted.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleIncidentApproval = async (id: string, approveStatus: 'APPROVED' | 'REJECTED', remarks: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/incidents/${id}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: approveStatus, remarks })
      });
      if (res.ok) {
        alert(`Incident ${approveStatus.toLowerCase()} successfully!`);
        fetchBusinessData();
      }
    } catch (err) {
      alert('[OFFLINE] Simulated approval status check.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleIncidentStatusUpdate = async (id: string, nextStatus: string, notes: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/incidents/${id}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: nextStatus, notes })
      });
      if (res.ok) {
        alert('Status updated successfully!');
        fetchBusinessData();
      }
    } catch (err) {
      alert('[OFFLINE] Simulated staff status update.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/broadcasts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(broadcastForm)
      });
      if (res.ok) {
        alert('Broadcast dispatched successfully!');
        setBroadcastForm({ ...broadcastForm, title: '', message: '' });
        fetchBusinessData();
      }
    } catch (err) {
      alert('[OFFLINE] Broadcast simulated successfully.');
    } finally {
      setIsLoading(false);
    }
  };

  const runReport = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/reports/${reportType}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setReportData(await res.json());
      }
    } catch (err) {
      if (reportType === 'incidents') {
        setReportData({ summary: { total: incidents.length, resolved: incidents.filter(i => i.status === 'RESOLVED').length, pending: incidents.filter(i => i.status !== 'RESOLVED').length }, data: incidents });
      } else if (reportType === 'payments') {
        const expected = payments.reduce((a, b) => a + b.amount, 0);
        const collected = payments.filter(p => p.status === 'PAID').reduce((a, b) => a + b.amount, 0);
        setReportData({ summary: { expected, collected, outstanding: expected - collected }, data: payments });
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Auth Screen
  if (!token) {
    return (
      <div className="flex-1 flex flex-col justify-center items-center px-4 py-12 bg-[#0F1C35]">
        <div className="w-full max-w-md bg-[#1B2A4A] border border-white/5 rounded-2xl p-8 shadow-2xl relative overflow-hidden">
          
          <div className="absolute top-0 left-0 right-0 h-[6px] bg-gradient-to-r from-[#00B8A9] to-[#E53935]" />
          
          <div className="text-center mb-6">
            <h1 className="text-3xl font-bold tracking-tight text-white mb-2">JGA Resident Connect</h1>
            <p className="text-[#A8B8D8] text-sm">Community Apartment Portal — Port 5000 Infrastructure</p>
          </div>

          {authError && (
            <div className="mb-6 bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-3 rounded-lg text-center font-medium">
              ⚠️ {authError}
            </div>
          )}

          {!otpSent && !isRegistering && (
            <div className="space-y-6">
              {/* Method Switcher */}
              <div className="flex gap-2 bg-[#0F1C35] p-1 rounded-xl">
                <button
                  onClick={() => setAuthMethod('MOBILE')}
                  className={`flex-1 py-2 text-center text-xs font-semibold rounded-lg transition-all ${
                    authMethod === 'MOBILE' ? 'bg-[#00B8A9] text-[#0F1C35]' : 'text-[#A8B8D8]'
                  }`}
                >
                  Mobile OTP Login
                </button>
                <button
                  onClick={() => setAuthMethod('EMAIL')}
                  className={`flex-1 py-2 text-center text-xs font-semibold rounded-lg transition-all ${
                    authMethod === 'EMAIL' ? 'bg-[#00B8A9] text-[#0F1C35]' : 'text-[#A8B8D8]'
                  }`}
                >
                  Email Login (Future Ready)
                </button>
              </div>

              <form onSubmit={handleRequestOtp} className="space-y-4">
                {authMethod === 'MOBILE' ? (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#A8B8D8] mb-2">Mobile Number</label>
                    <input
                      type="tel"
                      placeholder="Enter 10-digit number"
                      required
                      value={mobile}
                      onChange={e => setMobile(e.target.value.replace(/\D/g, ''))}
                      className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#00B8A9] transition-colors"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#A8B8D8] mb-2">Email Address</label>
                    <input
                      type="email"
                      placeholder="Enter email address"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#00B8A9] transition-colors"
                    />
                  </div>
                )}

                {authMethod === 'MOBILE' && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#A8B8D8] mb-2">Prefer Delivery Channel</label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setOtpChannel('TELEGRAM')}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                          otpChannel === 'TELEGRAM'
                            ? 'border-[#00B8A9] bg-[#00B8A9]/10 text-white'
                            : 'border-white/10 bg-transparent text-[#A8B8D8]'
                        }`}
                      >
                        Telegram (Free)
                      </button>
                      <button
                        type="button"
                        onClick={() => setOtpChannel('WHATSAPP')}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                          otpChannel === 'WHATSAPP'
                            ? 'border-[#00B8A9] bg-[#00B8A9]/10 text-white'
                            : 'border-white/10 bg-transparent text-[#A8B8D8]'
                        }`}
                      >
                        WhatsApp Cloud
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-[#00B8A9] text-[#0F1C35] font-bold py-3 rounded-xl hover:opacity-90 transition-opacity mt-4"
                >
                  {isLoading ? 'Requesting OTP...' : 'Send OTP Key'}
                </button>
              </form>
            </div>
          )}

          {otpSent && !isRegistering && (
            <div className="space-y-6">
              <div className="text-center">
                <p className="text-sm text-[#A8B8D8] mb-4">Enter the 6-digit code sent to your account.</p>
                <div className="flex justify-between gap-2 max-w-xs mx-auto">
                  {otpDigits.map((digit, i) => (
                    <input
                      key={i}
                      ref={otpRefs[i]}
                      type="text"
                      maxLength={1}
                      value={digit}
                      onChange={e => handleOtpChange(i, e.target.value)}
                      onKeyDown={e => handleOtpKeyDown(i, e)}
                      className="w-12 h-14 bg-[#0F1C35] border border-white/10 rounded-xl text-center text-xl font-bold focus:outline-none"
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-between text-xs text-[#A8B8D8]">
                <span>Didn't receive it?</span>
                <button onClick={() => setOtpSent(false)} className="text-[#00B8A9] font-semibold hover:underline">
                  Resend OTP
                </button>
              </div>

              <button
                onClick={handleVerifyOtp}
                disabled={isLoading}
                className="w-full bg-[#00B8A9] text-[#0F1C35] font-bold py-3 rounded-xl hover:opacity-90 transition-opacity"
              >
                {isLoading ? 'Verifying...' : 'Verify & Continue'}
              </button>
            </div>
          )}

          {isRegistering && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="text-center mb-4">
                <h3 className="text-lg font-bold text-white">Resident Registration</h3>
                <p className="text-xs text-[#A8B8D8]">Direct flat assignment verification.</p>
              </div>

              <div>
                <label className="block text-xs uppercase text-[#A8B8D8] mb-1 font-medium">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="Rahul Sharma"
                  value={regForm.name}
                  onChange={e => setRegForm({ ...regForm, name: e.target.value })}
                  className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-4 py-2.5 text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs uppercase text-[#A8B8D8] mb-1 font-medium">Email Address (Optional)</label>
                <input
                  type="email"
                  placeholder="rahul@domain.com"
                  value={regForm.email}
                  onChange={e => setRegForm({ ...regForm, email: e.target.value })}
                  className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-4 py-2.5 text-sm focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs uppercase text-[#A8B8D8] mb-1 font-medium">Block</label>
                  <select
                    value={regForm.block}
                    onChange={e => setRegForm({ ...regForm, block: e.target.value })}
                    className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none text-[#A8B8D8]"
                  >
                    <option>Block A</option>
                    <option>Block B</option>
                    <option>Block C</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs uppercase text-[#A8B8D8] mb-1 font-medium">Flat Number</label>
                  <input
                    type="text"
                    required
                    value={regForm.flatNumber}
                    onChange={e => setRegForm({ ...regForm, flatNumber: e.target.value })}
                    className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs uppercase text-[#A8B8D8] mb-1 font-medium">Flat Type</label>
                  <select
                    value={regForm.flatType}
                    onChange={e => setRegForm({ ...regForm, flatType: e.target.value })}
                    className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none text-[#A8B8D8]"
                  >
                    <option>2BHK</option>
                    <option>3BHK</option>
                    <option>4BHK</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs uppercase text-[#A8B8D8] mb-1 font-medium">Resident Type</label>
                  <select
                    value={regForm.residentType}
                    onChange={e => setRegForm({ ...regForm, residentType: e.target.value as any })}
                    className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none text-[#A8B8D8]"
                  >
                    <option value="OWNER">Owner</option>
                    <option value="TENANT">Tenant</option>
                  </select>
                </div>
              </div>

              {regForm.residentType === 'TENANT' && ownerSuggestion && (
                <div className="bg-[#00B8A9]/10 border border-[#00B8A9]/20 p-3 rounded-lg text-xs">
                  🔗 Suggest owner profile link: <b>{ownerSuggestion.name}</b>
                </div>
              )}

              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setIsRegistering(false)}
                  className="flex-1 border border-white/10 py-2.5 rounded-xl text-sm font-semibold hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 bg-[#00B8A9] text-[#0F1C35] font-bold py-2.5 rounded-xl text-sm hover:opacity-90"
                >
                  Register
                </button>
              </div>
            </form>
          )}

        </div>
      </div>
    );
  }

  // Dashboard Core UI Layout
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#0F1C35] relative">
      
      {activeTab === 'marketplace' && (
        <div className="sticky top-0 z-50 bg-[#00B8A9] text-[#0F1C35] py-2 px-4 text-center text-xs md:text-sm font-bold flex justify-between items-center shadow-lg">
          <span>🏠 NO BROKER. NO COMMISSION. COMMUNITY ONLY. desk fees apply.</span>
          <a href={`tel:${settings.registrationDesk}`} className="underline hover:text-white transition-colors">
            📞 Desk: {settings.registrationDesk}
          </a>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">

        {/* Collapsible Left Sidebar for Desktop */}
        <aside className="hidden md:flex flex-col w-64 bg-[#1B2A4A] border-r border-white/5 p-4 justify-between">
          <div className="space-y-6">
            <div className="px-2">
              <h2 className="text-xl font-bold tracking-tight text-white font-outfit">JGA Connect</h2>
              <span className="text-[10px] text-[#A8B8D8] font-mono">ROLE: {user.role}</span>
            </div>

            <nav className="space-y-1">
              {[
                { tab: 'home', label: 'Home Feed', icon: '🏠' },
                { tab: 'incidents', label: 'Incidents Board', icon: '🛠' },
                { tab: 'marketplace', label: 'Marketplace', icon: '🛒' },
                { tab: 'payments', label: 'Dues & Ledger', icon: '💳' },
                { tab: 'minutes', label: 'EC/GBM Minutes', icon: '📝' },
                { tab: 'profile', label: 'My Flat Info', icon: '👤' },
              ].map(item => (
                <button
                  key={item.tab}
                  onClick={() => { setActiveTab(item.tab as any); setSelectedListing(null); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    activeTab === item.tab
                      ? 'bg-[#00B8A9] text-[#0F1C35]'
                      : 'text-[#A8B8D8] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="text-lg">{item.icon}</span>
                  {item.label}
                </button>
              ))}

              {['SUPER_ADMIN', 'PRESIDENT', 'SECRETARY', 'JOINT_SECRETARY', 'BLOCK_REP'].includes(user.role) && (
                <button
                  onClick={() => setActiveTab('admin')}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    activeTab === 'admin'
                      ? 'bg-[#00B8A9] text-[#0F1C35]'
                      : 'text-[#A8B8D8] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="text-lg">⚙️</span>
                  Admin Dashboard
                </button>
              )}

              {['SUPER_ADMIN', 'PRESIDENT', 'SECRETARY', 'JOINT_SECRETARY', 'BLOCK_REP'].includes(user.role) && (
                <button
                  onClick={() => { setActiveTab('reports'); runReport(); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    activeTab === 'reports'
                      ? 'bg-[#00B8A9] text-[#0F1C35]'
                      : 'text-[#A8B8D8] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="text-lg">📊</span>
                  Print Reports
                </button>
              )}
            </nav>
          </div>

          <div className="border-t border-white/5 pt-4">
            <div className="text-xs text-[#A8B8D8] mb-3">Logged in as {user.name}</div>
            <button
              onClick={handleLogout}
              className="w-full bg-red-500/10 border border-red-500/20 text-red-400 py-2.5 rounded-xl text-xs font-semibold hover:bg-red-500/20 transition-all"
            >
              Sign Out
            </button>
          </div>
        </aside>

        {/* Center Main Scroll View */}
        <main className="flex-1 flex flex-col overflow-y-auto px-4 py-6 md:px-8 relative pb-24 md:pb-6">

          {/* HOME FEED TAB */}
          {activeTab === 'home' && (
            <div className="space-y-6 max-w-4xl mx-auto w-full">
              <div className="flex justify-between items-center">
                <div>
                  <h1 className="text-3xl font-bold font-outfit text-white">Welcome, {user.name}</h1>
                  <p className="text-sm text-[#A8B8D8]">JGA Society Management Dashboard</p>
                </div>
                <button
                  onClick={() => setShowRaiseIncident(true)}
                  className="bg-[#00B8A9] text-[#0F1C35] font-bold px-4 py-2.5 rounded-xl flex items-center gap-2 shadow-lg"
                >
                  Raise Incident
                </button>
              </div>

              {/* Color coded widgets aggregates */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#1B2A4A] border border-white/5 rounded-xl p-4 flex flex-col justify-between">
                  <span className="text-xs text-[#A8B8D8] font-medium uppercase">Active Incidents</span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-3xl font-bold text-white">{incidents.filter(i => i.status !== 'CLOSED').length}</span>
                    <span className="text-xs text-red-400 font-semibold">{incidents.filter(i => i.priority === 'P1').length} P1</span>
                  </div>
                </div>
                <div className="bg-[#1B2A4A] border border-white/5 rounded-xl p-4 flex flex-col justify-between">
                  <span className="text-xs text-[#A8B8D8] font-medium uppercase">Pending Dues</span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-3xl font-bold text-white">₹{payments.filter(p => p.status === 'PENDING').reduce((a, b) => a + b.amount, 0).toLocaleString()}</span>
                    <span className="text-[10px] text-[#A8B8D8]">Incl. Convenience Fee</span>
                  </div>
                </div>
                <div className="bg-[#1B2A4A] border border-white/5 rounded-xl p-4 flex flex-col justify-between">
                  <span className="text-xs text-[#A8B8D8] font-medium uppercase">Market Listings</span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-3xl font-bold text-white">{listings.length}</span>
                    <span className="text-xs text-[#00B8A9] font-semibold">No Broker</span>
                  </div>
                </div>
                <div className="bg-[#1B2A4A] border border-white/5 rounded-xl p-4 flex flex-col justify-between">
                  <span className="text-xs text-[#A8B8D8] font-medium uppercase">Telegram Bot</span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className={`text-sm font-bold ${user.telegramChatId ? 'text-[#00B8A9]' : 'text-[#FB8C00]'}`}>
                      {user.telegramChatId ? '✅ Linked' : '⚠️ Not Linked'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Pulsing P1 Alert banner */}
              {incidents.some(i => i.priority === 'P1' && i.status === 'PENDING_APPROVAL') && (
                <div className="p1-pulse rounded-xl p-4 flex items-center justify-between shadow-xl">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">🚨</span>
                    <div>
                      <h4 className="font-bold text-sm md:text-base">Critical P1 incident requires immediate approval</h4>
                      <p className="text-xs opacity-90">{incidents.find(i => i.priority === 'P1' && i.status === 'PENDING_APPROVAL').title}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setActiveTab('incidents')}
                    className="bg-white text-red-600 font-bold px-3 py-1.5 rounded-lg text-xs hover:bg-opacity-95"
                  >
                    Act Now
                  </button>
                </div>
              )}

              {/* Notification broadcasts */}
              <div className="bg-[#1B2A4A] border border-white/5 rounded-2xl p-6">
                <h3 className="text-lg font-bold mb-4 font-outfit">Community Announcements</h3>
                <div className="space-y-4">
                  {broadcasts.length === 0 ? (
                    <p className="text-xs text-[#A8B8D8]">No announcements today.</p>
                  ) : (
                    broadcasts.map(bc => (
                      <div key={bc.id} className="border-b border-white/5 pb-4 last:border-0 last:pb-0">
                        <div className="flex justify-between items-start mb-1">
                          <h4 className="font-semibold text-sm text-[#00B8A9]">{bc.title}</h4>
                          <span className="text-[10px] text-[#A8B8D8]">{new Date(bc.createdAt).toLocaleDateString()}</span>
                        </div>
                        <p className="text-xs text-white/90 leading-relaxed whitespace-pre-line">{bc.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* INCIDENTS MANAGEMENT TAB */}
          {activeTab === 'incidents' && (
            <div className="space-y-6 max-w-4xl mx-auto w-full">
              <div className="flex justify-between items-center">
                <div>
                  <h1 className="text-2xl font-bold font-outfit">Incidents & Maintenance</h1>
                  <p className="text-xs text-[#A8B8D8]">Routed automatically based on categories (Security, Housekeeping, Maintenance)</p>
                </div>
                <button
                  onClick={() => setShowRaiseIncident(true)}
                  className="bg-[#00B8A9] text-[#0F1C35] font-bold px-4 py-2 rounded-xl text-sm flex items-center gap-2"
                >
                  Raise Incident
                </button>
              </div>

              {/* Incidents List */}
              <div className="space-y-4">
                {incidents.map(inc => (
                  <div key={inc.id} className="bg-[#1B2A4A] border border-white/5 rounded-xl p-5 space-y-4">
                    <div className="flex justify-between items-start">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            inc.priority === 'P1' ? 'p1-pulse' :
                            inc.priority === 'P2' ? 'bg-[#FB8C00] text-[#0F1C35]' :
                            inc.priority === 'P3' ? 'bg-yellow-400 text-[#0F1C35]' : 'bg-white/10 text-white'
                          }`}>
                            {inc.priority} - {inc.category}
                          </span>
                          <span className="text-xs text-[#A8B8D8]">ID: {inc.id.slice(-6)}</span>
                        </div>
                        <h3 className="font-bold text-white text-base mt-1">{inc.title}</h3>
                        <p className="text-xs text-[#A8B8D8]">{inc.description}</p>
                      </div>
                      <span className="bg-[#0F1C35] text-[#00B8A9] px-3 py-1 rounded-full text-xs font-semibold">
                        {inc.status.replace('_', ' ')}
                      </span>
                    </div>

                    {inc.beforeImage && (
                      <div className="h-40 relative rounded-lg overflow-hidden border border-white/5 max-w-sm">
                        <img src={inc.beforeImage} alt="before" className="object-cover w-full h-full" />
                      </div>
                    )}

                    <div className="flex justify-between items-center text-xs text-[#A8B8D8] border-t border-white/5 pt-3">
                      <span>Reporter: {inc.reporter.name}</span>
                      <span>Assignee: {inc.assignee?.name || 'Unassigned'}</span>
                    </div>

                    {/* Admin Approval Option */}
                    {inc.status === 'PENDING_APPROVAL' && ['SUPER_ADMIN', 'PRESIDENT', 'SECRETARY', 'JOINT_SECRETARY', 'BLOCK_REP'].includes(user.role) && (
                      <div className="flex gap-2 pt-2">
                        <button
                          onClick={() => handleIncidentApproval(inc.id, 'APPROVED', 'Approved via Web Dashboard')}
                          className="bg-[#00B8A9] text-[#0F1C35] font-bold px-3 py-1.5 rounded-lg text-xs"
                        >
                          Approve Dispatch
                        </button>
                        <button
                          onClick={() => {
                            const rem = prompt('Rejection remarks:');
                            if (rem) handleIncidentApproval(inc.id, 'REJECTED', rem);
                          }}
                          className="bg-red-500/10 border border-red-500/20 text-red-400 font-bold px-3 py-1.5 rounded-lg text-xs"
                        >
                          Reject
                        </button>
                      </div>
                    )}

                    {/* Staff status update option */}
                    {['IN_PROGRESS', 'ASSIGNED'].includes(inc.status) && ['SUPER_ADMIN', 'MAINTENANCE', 'SECURITY_STAFF', 'HOUSEKEEPING_STAFF'].includes(user.role) && (
                      <div className="flex gap-2 pt-2">
                        <button
                          onClick={() => handleIncidentStatusUpdate(inc.id, 'RESOLVED', 'Resolution notes: Completed')}
                          className="bg-[#43A047] text-white font-bold px-3 py-1.5 rounded-lg text-xs"
                        >
                          Mark Resolved
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DUES & PAYMENT TAB */}
          {activeTab === 'payments' && (
            <div className="space-y-6 max-w-4xl mx-auto w-full">
              <div className="flex justify-between items-center">
                <div>
                  <h1 className="text-2xl font-bold font-outfit">Maintenance Dues & Ledger</h1>
                  <p className="text-xs text-[#A8B8D8]">Razorpay integration (2% gateway charges passed to resident)</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowBookClubhouse(true)}
                    className="bg-[#00B8A9] text-[#0F1C35] font-bold px-3 py-2 rounded-xl text-xs"
                  >
                    Book Clubhouse
                  </button>
                </div>
              </div>

              {/* Payments ledger list */}
              <div className="bg-[#1B2A4A] border border-white/5 rounded-2xl p-6">
                <h3 className="text-lg font-bold mb-4 font-outfit">My Outstanding Bills</h3>
                <div className="space-y-4">
                  {payments.map(pay => (
                    <div key={pay.id} className="border-b border-white/5 pb-4 last:border-none last:pb-0 flex justify-between items-center">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            pay.status === 'PAID' ? 'bg-[#43A047]/10 text-[#43A047]' : 'bg-red-500/10 text-red-400'
                          }`}>
                            {pay.status}
                          </span>
                          <span className="text-xs text-[#A8B8D8] font-mono">{pay.invoiceNumber}</span>
                        </div>
                        <h4 className="font-semibold text-sm mt-1">{pay.description}</h4>
                        <p className="text-xs text-[#A8B8D8]">Due Date: {new Date(pay.dueDate).toLocaleDateString()}</p>
                      </div>

                      <div className="text-right">
                        <div className="text-lg font-bold text-[#00B8A9] font-mono">₹{pay.totalPaid.toLocaleString()}</div>
                        <div className="text-[10px] text-[#A8B8D8]">Base: ₹{pay.amount} + 2% Fee</div>
                        {pay.status === 'PENDING' && (
                          <button
                            onClick={() => handleMockPay(pay.id)}
                            className="bg-[#00B8A9] text-[#0F1C35] font-bold px-3 py-1 rounded-lg text-xs mt-2 hover:opacity-90 transition-opacity"
                          >
                            Pay via Razorpay
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* MEETING MINUTES TAB [NEW] */}
          {activeTab === 'minutes' && (
            <div className="space-y-6 max-w-4xl mx-auto w-full">
              <div className="flex justify-between items-center">
                <div>
                  <h1 className="text-2xl font-bold font-outfit text-white">EC & GBM Meeting Minutes</h1>
                  <p className="text-xs text-[#A8B8D8]">Repository of committee meetings and society resolutions</p>
                </div>
                {['SUPER_ADMIN', 'PRESIDENT', 'SECRETARY', 'JOINT_SECRETARY'].includes(user.role) && (
                  <button
                    onClick={() => setShowUploadMinutes(true)}
                    className="bg-[#00B8A9] text-[#0F1C35] font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1"
                  >
                    <span>➕</span> Upload Minutes
                  </button>
                )}
              </div>

              <div className="grid gap-4">
                {minutesList.map(minutes => (
                  <div key={minutes.id} className="bg-[#1B2A4A] border border-white/5 rounded-xl p-5 space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          minutes.type === 'EC' ? 'bg-[#00B8A9]/10 text-[#00B8A9]' : 'bg-yellow-400/10 text-yellow-400'
                        }`}>
                          {minutes.type} MINUTES
                        </span>
                        <h3 className="font-bold text-white text-base mt-2">{minutes.title}</h3>
                        <p className="text-xs text-[#A8B8D8] mt-1">Meeting Date: {new Date(minutes.meetingDate).toLocaleDateString()}</p>
                      </div>

                      <a
                        href={minutes.pdfUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-white/5 hover:bg-white/10 text-[#00B8A9] font-semibold text-xs px-3 py-1.5 rounded-lg border border-white/10"
                      >
                        📄 Download PDF
                      </a>
                    </div>
                    <p className="text-xs text-white/95 leading-relaxed bg-[#0F1C35] p-3 rounded-lg border border-white/5">{minutes.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MARKETPLACE TAB */}
          {activeTab === 'marketplace' && (
            <div className="space-y-6 max-w-4xl mx-auto w-full">
              <div className="flex justify-between items-center">
                <div>
                  <h1 className="text-2xl font-bold font-outfit">Property Marketplace</h1>
                  <p className="text-xs text-[#A8B8D8]">No broker commissions. Residents bidding system.</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowCreateListing(true)}
                    className="bg-[#00B8A9] text-[#0F1C35] font-bold px-3 py-2 rounded-xl text-xs"
                  >
                    Post Listing
                  </button>
                  <button
                    onClick={() => setShowCreateAd(true)}
                    className="bg-white/10 text-white font-bold px-3 py-2 rounded-xl text-xs"
                  >
                    Post Notice/Ad
                  </button>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                
                {/* Active properties */}
                <div className="space-y-4">
                  <h3 className="text-lg font-bold font-outfit text-white">Active Properties</h3>
                  {listings.map(list => (
                    <div key={list.id} className="bg-[#1B2A4A] border border-white/5 rounded-xl overflow-hidden">
                      <div className="h-48 relative bg-white/5">
                        <img src={list.images[0]} alt="property" className="object-cover w-full h-full" />
                        <span className="absolute top-3 right-3 bg-[#0F1C35] text-[#00B8A9] px-3 py-1 rounded-full text-xs font-bold font-mono">
                          {list.type === 'SALE' ? 'FOR SALE' : 'FOR RENT'}
                        </span>
                      </div>
                      
                      <div className="p-5 space-y-4">
                        <div>
                          <h4 className="font-bold text-white text-base leading-tight">{list.title}</h4>
                          <p className="text-xs text-[#A8B8D8] mt-1 line-clamp-2">{list.description}</p>
                        </div>

                        {/* Specs grid */}
                        <div className="grid grid-cols-3 gap-2 text-[10px] text-[#A8B8D8] bg-[#0F1C35] p-3 rounded-lg font-medium">
                          <div>BHK: <b className="text-white">{list.specs.BHK}</b></div>
                          <div>Floor: <b className="text-white">{list.specs.Floor}</b></div>
                          <div>Furnishing: <b className="text-white">{list.specs.Furnishing}</b></div>
                          <div>Facing: <b className="text-white">{list.specs.Facing}</b></div>
                          <div>Parking: <b className="text-white">{list.specs.Parking}</b></div>
                          <div>Age: <b className="text-white">{list.specs.Age}</b></div>
                        </div>

                        <div className="flex justify-between items-center border-t border-white/5 pt-4">
                          <div>
                            <span className="text-[10px] uppercase text-[#A8B8D8] font-semibold">Min Asking Price</span>
                            <div className="text-xl font-extrabold text-[#00B8A9] font-mono">
                              ₹{list.minPrice.toLocaleString()}
                            </div>
                          </div>
                          
                          <button
                            onClick={() => setSelectedListing(list)}
                            className="bg-[#00B8A9] text-[#0F1C35] font-bold px-3 py-2 rounded-xl text-xs"
                          >
                            View Bidding ({list.bids?.length || 0})
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Ads and parking */}
                <div className="space-y-6">
                  
                  {/* General Ad board */}
                  <div className="bg-[#1B2A4A] border border-white/5 rounded-2xl p-5 space-y-4">
                    <h3 className="text-lg font-bold font-outfit text-white">Notice & Classified Ads</h3>
                    <div className="space-y-4">
                      {ads.map(ad => (
                        <div key={ad.id} className="border-b border-white/5 pb-3 last:border-none last:pb-0">
                          <h4 className="font-semibold text-sm text-[#00B8A9]">{ad.title}</h4>
                          <p className="text-xs text-[#A8B8D8] mt-1">{ad.description}</p>
                          <span className="text-[10px] text-[#A8B8D8] mt-2 block">Posted by: {ad.postedBy?.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Spare Parking slots */}
                  <div className="bg-[#1B2A4A] border border-white/5 rounded-2xl p-5 space-y-4">
                    <h3 className="text-lg font-bold font-outfit text-white">Parking Slot Rental</h3>
                    <div className="space-y-3">
                      {parkingSlots.map(slot => (
                        <div key={slot.id} className="flex justify-between items-center border-b border-white/5 pb-3 last:border-none last:pb-0">
                          <div>
                            <h4 className="font-semibold text-xs text-white">{slot.slotDetails}</h4>
                            <span className="text-[10px] text-[#A8B8D8]">Lister: {slot.owner.name}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-bold text-[#00B8A9] font-mono">₹{slot.monthlyRent}/mo</span>
                            <button
                              onClick={() => alert('Chat negotiation initialized.')}
                              className="block bg-white/10 text-white font-bold px-2.5 py-1 rounded text-[10px] mt-1"
                            >
                              Negotiate
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>

              </div>

              {/* Bidding Modal */}
              {selectedListing && (
                <div className="fixed inset-0 bg-[#0F1C35]/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                  <div className="bg-[#1B2A4A] border border-white/10 w-full max-w-lg rounded-2xl p-6 relative shadow-2xl">
                    <button 
                      onClick={() => setSelectedListing(null)}
                      className="absolute top-4 right-4 text-white text-xl hover:opacity-80"
                    >
                      ✕
                    </button>
                    
                    <h3 className="text-lg font-bold font-outfit text-white mb-2">{selectedListing.title}</h3>
                    <p className="text-xs text-[#A8B8D8] mb-4">Min increments: {settings.minIncrementStep}</p>
                    
                    <div className="space-y-4 max-h-60 overflow-y-auto border-y border-white/5 py-4 my-4">
                      <h4 className="text-xs font-semibold uppercase text-[#A8B8D8]">Live Bids</h4>
                      {selectedListing.bids?.length === 0 ? (
                        <p className="text-xs text-[#A8B8D8] italic">No bids placed yet.</p>
                      ) : (
                        selectedListing.bids.map((bid: any) => (
                          <div key={bid.id} className="flex justify-between items-center py-2 border-b border-white/5 last:border-none">
                            <div>
                              <div className="text-xs font-bold text-white">{bid.bidder.name}</div>
                              <span className="text-[10px] text-[#A8B8D8]">{new Date(bid.timestamp).toLocaleString()}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[#00B8A9] font-bold font-mono">₹{bid.amount.toLocaleString()}</span>
                              {selectedListing.listedBy.id === user.id && bid.status === 'PLACED' && (
                                <button
                                  onClick={() => handleAcceptBid(bid.id, selectedListing.id)}
                                  className="bg-[#00B8A9] text-[#0F1C35] font-bold px-2 py-1 rounded text-[10px]"
                                >
                                  Accept Bid
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {selectedListing.listedBy.id !== user.id && (
                      <div className="flex gap-2">
                        <input
                          id="bidInput"
                          type="number"
                          placeholder="Enter bid amount"
                          className="flex-1 bg-[#0F1C35] border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                        />
                        <button
                          onClick={() => {
                            const val = (document.getElementById('bidInput') as HTMLInputElement).value;
                            if (val) handlePlaceBidSubmit(selectedListing.id, parseInt(val));
                          }}
                          className="bg-[#00B8A9] text-[#0F1C35] font-bold px-4 py-2.5 rounded-xl text-xs"
                        >
                          Submit Bid
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>
          )}

          {/* PROFILE TAB (Automated Notifications - No prefs to configure) */}
          {activeTab === 'profile' && (
            <div className="space-y-6 max-w-4xl mx-auto w-full">
              <h1 className="text-2xl font-bold font-outfit">My Flat Profile</h1>
              
              <div className="bg-[#1B2A4A] border border-white/5 rounded-xl p-6 grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-white">Details</h3>
                  <div className="space-y-2 text-sm text-[#A8B8D8]">
                    <div>Name: <b className="text-white">{user.name}</b></div>
                    <div>Mobile: <b className="text-white">{user.mobile}</b></div>
                    {user.email && <div>Email: <b className="text-white">{user.email}</b></div>}
                    <div>Resident Type: <b className="text-white">{user.residentType || 'OWNER'}</b></div>
                    <div>Flat Assigned: <b className="text-white">Block A — 101</b></div>
                  </div>
                </div>

                <div className="bg-[#0F1C35] p-5 rounded-xl space-y-4">
                  <h3 className="text-md font-bold text-white flex items-center gap-2">
                    <span>🤖</span> Telegram Bot Link
                  </h3>
                  <p className="text-xs text-[#A8B8D8]">
                    Link your Telegram account to receive alerts for free. If not linked, notifications default to WhatsApp.
                  </p>
                  
                  {user.telegramChatId ? (
                    <div className="bg-[#43A047]/10 border border-[#43A047]/20 p-3 rounded-lg text-xs text-[#43A047] font-semibold text-center">
                      ✓ Linked to Telegram Chat ID: {user.telegramChatId}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <a
                        href={`https://t.me/ResidentConnectBot?start=${user.mobile}`}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full bg-[#00B8A9] text-[#0F1C35] font-bold py-2.5 rounded-xl text-xs block text-center"
                      >
                        Link Telegram Account
                      </a>
                      <button
                        onClick={async () => {
                          setIsLoading(true);
                          try {
                            const res = await fetch(`${API_BASE}/auth/telegram-webhook`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ message: { chat: { id: 123456 }, text: `/start ${user.mobile}` } })
                            });
                            if (res.ok) {
                              alert('Telegram Mock account linked successfully!');
                              const updated = { ...user, telegramChatId: '123456' };
                              setUser(updated);
                              localStorage.setItem('user', JSON.stringify(updated));
                            }
                          } catch (err) {
                            alert('Mock webhook linking error.');
                          } finally {
                            setIsLoading(false);
                          }
                        }}
                        className="w-full bg-white/10 text-white font-bold py-2.5 rounded-xl text-xs"
                      >
                        [MOCK LINK] Simulate /start Bot Hook
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ADMIN CONSOLE DASHBOARD TAB */}
          {activeTab === 'admin' && (
            <div className="space-y-6 max-w-4xl mx-auto w-full">
              <h1 className="text-2xl font-bold font-outfit">Admin Control Panel</h1>
              
              <div className="grid md:grid-cols-2 gap-6">
                
                {/* Broadcast composer */}
                <form onSubmit={handleSendBroadcast} className="bg-[#1B2A4A] border border-white/5 rounded-2xl p-6 space-y-4">
                  <h3 className="text-lg font-bold font-outfit text-white">Broadcast Announcement</h3>
                  
                  <div>
                    <label className="block text-xs uppercase text-[#A8B8D8] mb-1 font-medium">Message Subject</label>
                    <input
                      type="text"
                      required
                      placeholder="Maintenance Notice: Power Downtime"
                      value={broadcastForm.title}
                      onChange={e => setBroadcastForm({ ...broadcastForm, title: e.target.value })}
                      className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-4 py-2.5 text-sm focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase text-[#A8B8D8] mb-1 font-medium">Message Details</label>
                    <textarea
                      rows={4}
                      required
                      placeholder="Write message contents here..."
                      value={broadcastForm.message}
                      onChange={e => setBroadcastForm({ ...broadcastForm, message: e.target.value })}
                      className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-4 py-2.5 text-sm focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs uppercase text-[#A8B8D8] mb-1 font-medium">Audience</label>
                      <select
                        value={broadcastForm.audienceType}
                        onChange={e => setBroadcastForm({ ...broadcastForm, audienceType: e.target.value as any })}
                        className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none text-[#A8B8D8]"
                      >
                        <option value="ALL">All Residents</option>
                        <option value="BLOCK">Specific Block</option>
                        <option value="FLAT">Specific Flat</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs uppercase text-[#A8B8D8] mb-2 font-medium">Channels</label>
                    <div className="flex gap-2">
                      {['PUSH', 'WHATSAPP', 'TELEGRAM'].map(channel => (
                        <button
                          key={channel}
                          type="button"
                          onClick={() => {
                            const current = broadcastForm.channels.includes(channel)
                              ? broadcastForm.channels.filter(c => c !== channel)
                              : [...broadcastForm.channels, channel];
                            setBroadcastForm({ ...broadcastForm, channels: current });
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                            broadcastForm.channels.includes(channel)
                              ? 'bg-[#00B8A9] text-[#0F1C35]'
                              : 'bg-[#0F1C35] text-[#A8B8D8] border border-white/5'
                          }`}
                        >
                          {channel}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-[#00B8A9] text-[#0F1C35] font-bold py-3 rounded-xl text-sm"
                  >
                    Dispatch Broadcast
                  </button>
                </form>

                {/* Configurations */}
                <div className="bg-[#1B2A4A] border border-white/5 rounded-2xl p-6 space-y-6">
                  <h3 className="text-lg font-bold font-outfit text-white">System Parameters</h3>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Registration Assistance Desk No.</label>
                      <input
                        type="text"
                        value={settings.registrationDesk}
                        onChange={e => setSettings({ ...settings, registrationDesk: e.target.value })}
                        className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Bidding Minimum Increment</label>
                      <input
                        type="text"
                        value={settings.minIncrementStep}
                        onChange={e => setSettings({ ...settings, minIncrementStep: e.target.value })}
                        className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                      />
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* REPORTS SCREEN VIEW */}
          {activeTab === 'reports' && (
            <div className="space-y-6 max-w-4xl mx-auto w-full no-print">
              <div className="flex justify-between items-center border-b border-white/5 pb-4">
                <div>
                  <h1 className="text-2xl font-bold font-outfit">Branded Community Reports</h1>
                  <p className="text-xs text-[#A8B8D8]">Print styles formats pre-applied for A4 export formats</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => window.print()}
                    className="bg-[#00B8A9] text-[#0F1C35] font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1"
                  >
                    <span>🖨</span> Print / PDF
                  </button>
                </div>
              </div>

              <div className="flex gap-2 bg-[#1B2A4A] p-1.5 rounded-xl border border-white/5 max-w-md">
                {[
                  { type: 'incidents', label: 'Incidents' },
                  { type: 'payments', label: 'Payments Dues' }
                ].map(item => (
                  <button
                    key={item.type}
                    onClick={() => { setReportType(item.type as any); setReportData(null); }}
                    className={`flex-1 text-center py-2 rounded-lg text-xs font-semibold transition-all ${
                      reportType === item.type
                        ? 'bg-[#0F1C35] text-[#00B8A9]'
                        : 'text-[#A8B8D8]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {reportData ? (
                <div className="bg-[#1B2A4A] border border-white/5 rounded-2xl p-6 space-y-6">
                  
                  <div className="text-center pb-4 border-b border-white/5">
                    <h2 className="text-xl font-bold text-white uppercase tracking-wider font-outfit">JGA RESIDENT CONNECT LEDGER</h2>
                    <p className="text-xs text-[#A8B8D8]">Generated: {new Date().toLocaleString()}</p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-[#A8B8D8]">
                          {reportType === 'incidents' && (
                            <>
                              <th className="pb-3 font-semibold">Incident Details</th>
                              <th className="pb-3 font-semibold">Priority</th>
                              <th className="pb-3 font-semibold">Category</th>
                              <th className="pb-3 font-semibold">Status</th>
                            </>
                          )}
                          {reportType === 'payments' && (
                            <>
                              <th className="pb-3 font-semibold">Invoice Number</th>
                              <th className="pb-3 font-semibold">Description</th>
                              <th className="pb-3 font-semibold">Amount</th>
                              <th className="pb-3 font-semibold">Status</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {reportData.data?.map((item: any, index: number) => (
                          <tr key={index} className="border-b border-white/5 last:border-0 hover:bg-white/5">
                            {reportType === 'incidents' && (
                              <>
                                <td className="py-3 font-medium text-white">{item.title}</td>
                                <td className="py-3 font-mono">{item.priority}</td>
                                <td className="py-3">{item.category}</td>
                                <td className="py-3 text-[#00B8A9] font-medium">{item.status}</td>
                              </>
                            )}
                            {reportType === 'payments' && (
                              <>
                                <td className="py-3 font-mono text-white">{item.invoiceNumber}</td>
                                <td className="py-3">{item.description}</td>
                                <td className="py-3 font-mono font-bold text-[#00B8A9]">₹{item.totalPaid.toLocaleString()}</td>
                                <td className="py-3">{item.status}</td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                </div>
              ) : (
                <div className="bg-[#1B2A4A] p-8 rounded-2xl text-center border border-white/5">
                  <button onClick={runReport} className="bg-[#00B8A9] text-[#0F1C35] font-bold px-4 py-2 rounded-xl text-xs">
                    Run Report Query
                  </button>
                </div>
              )}

            </div>
          )}

        </main>
      </div>

      {/* Popups Forms */}
      {showRaiseIncident && (
        <div className="fixed inset-0 bg-[#0F1C35]/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1B2A4A] border border-white/10 w-full max-w-md rounded-2xl p-6 relative">
            <button onClick={() => setShowRaiseIncident(false)} className="absolute top-4 right-4 text-white text-xl">✕</button>
            <h3 className="text-lg font-bold text-white mb-4">Raise Incident</h3>
            <form onSubmit={handleRaiseIncidentSubmit} className="space-y-4">
              <div>
                <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Title</label>
                <input
                  type="text"
                  required
                  placeholder="Water leakage or Power cut"
                  value={incidentForm.title}
                  onChange={e => setIncidentForm({ ...incidentForm, title: e.target.value })}
                  className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Description</label>
                <textarea
                  required
                  placeholder="Details about the leak/hazard..."
                  value={incidentForm.description}
                  onChange={e => setIncidentForm({ ...incidentForm, description: e.target.value })}
                  className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Category</label>
                  <select
                    value={incidentForm.category}
                    onChange={e => setIncidentForm({ ...incidentForm, category: e.target.value })}
                    className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none text-[#A8B8D8]"
                  >
                    <option>PLUMBING</option>
                    <option>ELECTRICAL</option>
                    <option>COMMON_AREA</option>
                    <option>LIFT_ELEVATOR</option>
                    <option>PEST_CONTROL</option>
                    <option>SECURITY</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Priority</label>
                  <select
                    value={incidentForm.priority}
                    onChange={e => setIncidentForm({ ...incidentForm, priority: e.target.value as any })}
                    className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none text-[#A8B8D8]"
                  >
                    <option value="P1">P1 - Critical Alert</option>
                    <option value="P2">P2 - High Alert</option>
                    <option value="P3">P3 - Medium Assign</option>
                    <option value="P4">P4 - Low Log</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full bg-[#00B8A9] text-[#0F1C35] font-bold py-2.5 rounded-xl text-sm"
              >
                Submit Incident
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Upload minutes modal [NEW] */}
      {showUploadMinutes && (
        <div className="fixed inset-0 bg-[#0F1C35]/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1B2A4A] border border-white/10 w-full max-w-md rounded-2xl p-6 relative">
            <button onClick={() => setShowUploadMinutes(false)} className="absolute top-4 right-4 text-white text-xl">✕</button>
            <h3 className="text-lg font-bold text-white mb-4">Upload Meeting Minutes</h3>
            <form onSubmit={handleUploadMinutesSubmit} className="space-y-4">
              <div>
                <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Meeting Title</label>
                <input
                  type="text"
                  required
                  placeholder="EC Minutes June 2026"
                  value={minutesForm.title}
                  onChange={e => setMinutesForm({ ...minutesForm, title: e.target.value })}
                  className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Meeting Type</label>
                  <select
                    value={minutesForm.type}
                    onChange={e => setMinutesForm({ ...minutesForm, type: e.target.value as any })}
                    className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none text-xs text-[#A8B8D8]"
                  >
                    <option value="EC">EC Meeting</option>
                    <option value="GBM">GBM Meeting</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Meeting Date</label>
                  <input
                    type="date"
                    required
                    value={minutesForm.meetingDate}
                    onChange={e => setMinutesForm({ ...minutesForm, meetingDate: e.target.value })}
                    className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none text-xs text-[#A8B8D8]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Document Link / PDF URL</label>
                <input
                  type="text"
                  required
                  value={minutesForm.pdfUrl}
                  onChange={e => setMinutesForm({ ...minutesForm, pdfUrl: e.target.value })}
                  className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none text-xs"
                />
              </div>
              <div>
                <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Summary / Resolution Text</label>
                <textarea
                  required
                  rows={4}
                  placeholder="Key decisions taken..."
                  value={minutesForm.summary}
                  onChange={e => setMinutesForm({ ...minutesForm, summary: e.target.value })}
                  className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-[#00B8A9] text-[#0F1C35] font-bold py-2.5 rounded-xl text-sm"
              >
                Upload & Notify Residents
              </button>
            </form>
          </div>
        </div>
      )}

      {showBookClubhouse && (
        <div className="fixed inset-0 bg-[#0F1C35]/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1B2A4A] border border-white/10 w-full max-w-md rounded-2xl p-6 relative">
            <button onClick={() => setShowBookClubhouse(false)} className="absolute top-4 right-4 text-white text-xl">✕</button>
            <h3 className="text-lg font-bold text-white mb-4">Book Clubhouse</h3>
            <form onSubmit={handleBookClubhouseSubmit} className="space-y-4">
              <div>
                <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Space Name</label>
                <select
                  value={clubhouseForm.spaceName}
                  onChange={e => setClubhouseForm({ ...clubhouseForm, spaceName: e.target.value })}
                  className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none text-[#A8B8D8]"
                >
                  <option>Party Hall</option>
                  <option>Conference Room</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Start Time</label>
                  <input
                    type="datetime-local"
                    required
                    value={clubhouseForm.startTime}
                    onChange={e => setClubhouseForm({ ...clubhouseForm, startTime: e.target.value })}
                    className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-[#A8B8D8]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase text-[#A8B8D8] mb-1">End Time</label>
                  <input
                    type="datetime-local"
                    required
                    value={clubhouseForm.endTime}
                    onChange={e => setClubhouseForm({ ...clubhouseForm, endTime: e.target.value })}
                    className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-[#A8B8D8]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full bg-[#00B8A9] text-[#0F1C35] font-bold py-2.5 rounded-xl text-sm"
              >
                Request Booking
              </button>
            </form>
          </div>
        </div>
      )}

      {showCreateListing && (
        <div className="fixed inset-0 bg-[#0F1C35]/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1B2A4A] border border-white/10 w-full max-w-md rounded-2xl p-6 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setShowCreateListing(false)} className="absolute top-4 right-4 text-white text-xl">✕</button>
            <h3 className="text-lg font-bold text-white mb-4">Post Property Listing</h3>
            <form onSubmit={e => {
              e.preventDefault();
              alert('Listing created mock.');
              setShowCreateListing(false);
            }} className="space-y-4 text-xs">
              <div>
                <label className="block text-xs uppercase text-[#A8B8D8] mb-1">Listing Type</label>
                <select
                  value={listingForm.type}
                  onChange={e => setListingForm({ ...listingForm, type: e.target.value as any })}
                  className="w-full bg-[#0F1C35] border border-white/10 rounded-xl px-3 py-2 text-white text-xs"
                >
                  <option value="SALE">Sale</option>
                  <option value="RENT">Rent</option>
                </select>
              </div>
              <button type="submit" className="w-full bg-[#00B8A9] text-[#0F1C35] font-bold py-2.5 rounded-xl text-sm">Post Listing</button>
            </form>
          </div>
        </div>
      )}

      {showCreateAd && (
        <div className="fixed inset-0 bg-[#0F1C35]/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1B2A4A] border border-white/10 w-full max-w-md rounded-2xl p-6 relative">
            <button onClick={() => setShowCreateAd(false)} className="absolute top-4 right-4 text-white text-xl">✕</button>
            <h3 className="text-lg font-bold text-white mb-4">Post Notice board Ad</h3>
            <form onSubmit={e => {
              e.preventDefault();
              setShowCreateAd(false);
            }} className="space-y-4">
              <button type="submit" className="w-full bg-[#00B8A9] text-[#0F1C35] font-bold py-2.5 rounded-xl text-sm">Publish Notice</button>
            </form>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION TAB BAR */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#1B2A4A] border-t border-white/5 px-2 py-2 flex justify-around items-center no-print">
        {[
          { tab: 'home', label: 'Home', icon: '🏠' },
          { tab: 'incidents', label: 'Incidents', icon: '🛠' },
          { tab: 'marketplace', label: 'Market', icon: '🛒' },
          { tab: 'minutes', label: 'Minutes', icon: '📝' },
          { tab: 'profile', label: 'Profile', icon: '👤' },
        ].map(item => (
          <button
            key={item.tab}
            onClick={() => { setActiveTab(item.tab as any); setSelectedListing(null); }}
            className={`flex flex-col items-center py-1 transition-all ${
              activeTab === item.tab ? 'text-[#00B8A9] scale-110' : 'text-[#A8B8D8]'
            }`}
          >
            <span className="text-xl mb-0.5">{item.icon}</span>
            <span className="text-[10px] font-medium">{item.label}</span>
          </button>
        ))}

        <button
          onClick={() => setShowRaiseIncident(true)}
          className="absolute -top-6 right-6 bg-[#00B8A9] text-[#0F1C35] w-12 h-12 rounded-full flex items-center justify-center shadow-2xl font-bold border-4 border-[#0F1C35]"
        >
          ➕
        </button>
      </nav>

    </div>
  );
}
