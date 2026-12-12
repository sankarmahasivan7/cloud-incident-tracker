import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const mockAuthService = vi.hoisted(() => ({
  loginRequest: vi.fn(),
  registerRequest: vi.fn(),
  fetchCurrentUser: vi.fn(),
}));

const mockAnalyticsService = vi.hoisted(() => ({
  fetchDashboardAnalytics: vi.fn(),
  fetchSeverityAnalytics: vi.fn(),
  fetchStatusAnalytics: vi.fn(),
  fetchServiceAnalytics: vi.fn(),
  fetchIncidentTrends: vi.fn(),
}));

const mockIncidentService = vi.hoisted(() => ({
  fetchIncidents: vi.fn(),
  fetchIncidentById: vi.fn(),
  createIncident: vi.fn(),
  updateIncident: vi.fn(),
  transitionIncidentStatus: vi.fn(),
  fetchIncidentHistory: vi.fn(),
  deleteIncident: vi.fn(),
}));

const mockServiceRegistry = vi.hoisted(() => ({
  fetchServices: vi.fn(),
  fetchServiceById: vi.fn(),
  fetchServiceIncidents: vi.fn(),
  createService: vi.fn(),
  updateService: vi.fn(),
  deleteService: vi.fn(),
}));

const mockPostMortemService = vi.hoisted(() => ({
  fetchPostMortems: vi.fn(),
  fetchPostMortemById: vi.fn(),
  fetchPostMortemByIncidentId: vi.fn(),
  createPostMortem: vi.fn(),
  updatePostMortem: vi.fn(),
}));

const mockUserService = vi.hoisted(() => ({
  fetchAssignableUsers: vi.fn(),
  fetchUsers: vi.fn(),
  updateUserRole: vi.fn(),
}));

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => (
      <div data-testid="responsive-chart" style={{ width: 600, height: 240 }}>
        {children}
      </div>
    ),
  };
});

vi.mock('../services/authService.js', () => mockAuthService);
vi.mock('../services/analyticsService.js', () => mockAnalyticsService);
vi.mock('../services/incidentService.js', () => mockIncidentService);
vi.mock('../services/serviceRegistryService.js', () => mockServiceRegistry);
vi.mock('../services/postMortemService.js', () => mockPostMortemService);
vi.mock('../services/userService.js', () => mockUserService);

import { Route, Routes } from 'react-router-dom';
import ProtectedRoute from '../components/routes/ProtectedRoute.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import IncidentDetailPage from '../pages/IncidentDetailPage.jsx';
import IncidentsPage from '../pages/IncidentsPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import PostMortemDetailPage from '../pages/PostMortemDetailPage.jsx';
import PostMortemsPage from '../pages/PostMortemsPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import ServiceDetailPage from '../pages/ServiceDetailPage.jsx';
import ServicesPage from '../pages/ServicesPage.jsx';
import UsersPage from '../pages/UsersPage.jsx';
import {
  apiClient,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../services/apiClient.js';
import { TOKEN_STORAGE_KEY, USER_ROLES } from '../utils/constants.js';

const ENGINEER_USER = {
  id: 'eng-1',
  name: 'Alice SRE',
  email: 'alice@example.com',
  role: USER_ROLES.ENGINEER,
};

const ADMIN_USER = {
  id: 'admin-1',
  name: 'Root Admin',
  email: 'admin@example.com',
  role: USER_ROLES.ADMIN,
};

const SAMPLE_SERVICE = {
  _id: 'svc-1',
  name: 'auth-gateway',
  description: 'Edge identity proxy.',
  environment: 'PRODUCTION',
  owner: 'Core Identity',
  createdAt: '2026-12-10T00:00:00.000Z',
  impact: {
    totalIncidents: 3,
    activeIncidents: 1,
    resolvedIncidents: 2,
    criticalIncidents: 1,
    mostRecentIncident: null,
  },
};

const renderWithRouter = (initialRoute = '/dashboard') =>
  render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/incidents" element={<IncidentsPage />} />
              <Route path="/incidents/:id" element={<IncidentDetailPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/services/:id" element={<ServiceDetailPage />} />
              <Route path="/postmortems" element={<PostMortemsPage />} />
              <Route path="/postmortems/:id" element={<PostMortemDetailPage />} />
              <Route element={<ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]} />}>
                <Route path="/users" element={<UsersPage />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );

describe('Stage 10 Frontend Integration & UI Tests', () => {
  beforeEach(() => {
    localStorage.clear();

    mockAnalyticsService.fetchDashboardAnalytics.mockResolvedValue({
      summary: {
        totalIncidents: 4,
        activeIncidents: 1,
        investigatingIncidents: 1,
        mitigatedIncidents: 0,
        resolvedIncidents: 3,
        criticalIncidents: 1,
        overallMttrMinutes: 45,
        mttrSampleCount: 3,
      },
      statusDistribution: [
        { status: 'INVESTIGATING', count: 1, percentage: 25 },
        { status: 'RESOLVED', count: 3, percentage: 75 },
      ],
      recentIncidents: [
        {
          _id: 'inc-1',
          incidentId: 'INC-20261212-ABC123',
          title: 'Gateway 502 Outage',
          severity: 'SEV-1',
          status: 'INVESTIGATING',
          detectedAt: '2026-12-12T10:00:00.000Z',
        },
      ],
    });
    mockAnalyticsService.fetchSeverityAnalytics.mockResolvedValue({
      breakdown: [
        { severity: 'SEV-1', totalIncidents: 1, activeIncidents: 1, resolvedIncidents: 0 },
        { severity: 'SEV-2', totalIncidents: 3, activeIncidents: 0, resolvedIncidents: 3 },
      ],
    });
    mockAnalyticsService.fetchIncidentTrends.mockResolvedValue({
      trends: [
        { date: '2026-12-12', totalIncidents: 4, resolvedIncidents: 3, activeIncidents: 1 },
      ],
    });
    mockAnalyticsService.fetchServiceAnalytics.mockResolvedValue({
      services: [
        {
          serviceId: 'svc-1',
          name: 'auth-gateway',
          environment: 'PRODUCTION',
          totalIncidents: 3,
          activeIncidents: 1,
          resolvedIncidents: 2,
          criticalIncidents: 1,
          averageResolutionMinutes: 45,
        },
      ],
    });

    mockServiceRegistry.fetchServices.mockResolvedValue({
      services: [SAMPLE_SERVICE],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    mockServiceRegistry.fetchServiceById.mockResolvedValue(SAMPLE_SERVICE);
    mockServiceRegistry.fetchServiceIncidents.mockResolvedValue({
      service: SAMPLE_SERVICE,
      incidents: [],
      pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
    });

    mockUserService.fetchAssignableUsers.mockResolvedValue([ENGINEER_USER, ADMIN_USER]);
    mockUserService.fetchUsers.mockResolvedValue([
      { ...ADMIN_USER, createdAt: '2026-12-01T00:00:00.000Z' },
      { ...ENGINEER_USER, createdAt: '2026-12-02T00:00:00.000Z' },
    ]);
  });

  it('configures Axios Bearer token storage and interceptor behavior accurately', () => {
    expect(getStoredToken()).toBeNull();
    setStoredToken('jwt-sample-token');
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('jwt-sample-token');
    expect(getStoredToken()).toBe('jwt-sample-token');

    const reqHandler = apiClient.interceptors.request.handlers[0].fulfilled;
    const config = reqHandler({ headers: {} });
    expect(config.headers.Authorization).toBe('Bearer jwt-sample-token');

    clearStoredToken();
    expect(getStoredToken()).toBeNull();
  });

  it('redirects unauthenticated users to /login and performs Login + Error display', async () => {
    const user = userEvent.setup();
    renderWithRouter('/dashboard');

    expect(await screen.findByText('Sign in to your account')).toBeInTheDocument();

    mockAuthService.loginRequest.mockRejectedValueOnce({
      response: { data: { message: 'Invalid email or password' } },
    });

    await user.type(screen.getByLabelText(/Email Address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/Password/i), 'WrongPass!1');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();

    mockAuthService.loginRequest.mockResolvedValueOnce({
      token: 'valid-jwt',
      user: ENGINEER_USER,
    });

    await user.clear(screen.getByLabelText(/Password/i));
    await user.type(screen.getByLabelText(/Password/i), 'StrongPass!2026');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByText('Total Incidents')).toBeInTheDocument();
    expect(getStoredToken()).toBe('valid-jwt');
  });

  it('enforces client-side registration validation and never sends an ADMIN role', async () => {
    const user = userEvent.setup();
    renderWithRouter('/register');

    expect(await screen.findByText('Create an Engineer account')).toBeInTheDocument();
    expect(screen.queryByLabelText(/^role$/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/Full Name/i), 'Alice SRE');
    await user.type(screen.getByLabelText(/Email Address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^Password/i), 'weak');
    await user.type(screen.getByLabelText(/Confirm Password/i), 'weak');
    await user.click(screen.getByRole('button', { name: 'Register' }));

    expect(
      await screen.findByText(/Password must be 8–72 characters/i)
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^Password/i));
    await user.clear(screen.getByLabelText(/Confirm Password/i));
    await user.type(screen.getByLabelText(/^Password/i), 'StrongPass!2026');
    await user.type(screen.getByLabelText(/Confirm Password/i), 'Mismatch!2026');
    await user.click(screen.getByRole('button', { name: 'Register' }));

    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();

    mockAuthService.registerRequest.mockResolvedValueOnce({
      token: 'new-eng-jwt',
      user: ENGINEER_USER,
    });
    await user.clear(screen.getByLabelText(/Confirm Password/i));
    await user.type(screen.getByLabelText(/Confirm Password/i), 'StrongPass!2026');
    await user.click(screen.getByRole('button', { name: 'Register' }));

    await waitFor(() => {
      expect(mockAuthService.registerRequest).toHaveBeenCalledWith({
        name: 'Alice SRE',
        email: 'alice@example.com',
        password: 'StrongPass!2026',
      });
    });
  });

  it('renders Dashboard loading, KPI stats, Recharts containers, empty state, and API error alerts', async () => {
    setStoredToken('eng-token');
    mockAuthService.fetchCurrentUser.mockResolvedValue(ENGINEER_USER);

    let resolveDash;
    mockAnalyticsService.fetchDashboardAnalytics.mockImplementationOnce(
      () => new Promise((r) => { resolveDash = r; })
    );

    renderWithRouter('/dashboard');
    expect(await screen.findByText('Aggregating operational metrics...')).toBeInTheDocument();

    resolveDash({
      summary: {
        totalIncidents: 0,
        activeIncidents: 0,
        investigatingIncidents: 0,
        mitigatedIncidents: 0,
        resolvedIncidents: 0,
        criticalIncidents: 0,
        overallMttrMinutes: null,
        mttrSampleCount: 0,
      },
      statusDistribution: [],
      recentIncidents: [],
    });

    expect(await screen.findByText('No incident status data')).toBeInTheDocument();
    expect(screen.getByText('Average MTTR')).toBeInTheDocument();

    mockAnalyticsService.fetchDashboardAnalytics.mockRejectedValueOnce({
      response: { data: { message: 'Analytics aggregation unavailable' } },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(await screen.findByText('Analytics aggregation unavailable')).toBeInTheDocument();
  });

  it('blocks ENGINEER from /users and admin actions on /services while ADMIN accesses User Management', async () => {
    const user = userEvent.setup();
    setStoredToken('eng-token');
    mockAuthService.fetchCurrentUser.mockResolvedValue(ENGINEER_USER);

    renderWithRouter('/users');
    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'User Management' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Services' }));
    expect(await screen.findByText('auth-gateway')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Register Service' })).not.toBeInTheDocument();
  });

  it('allows ADMIN to manage microservices and switch user roles (excluding self)', async () => {
    const user = userEvent.setup();
    setStoredToken('admin-token');
    mockAuthService.fetchCurrentUser.mockResolvedValue(ADMIN_USER);

    renderWithRouter('/users');
    expect(await screen.findByText('User & Role Administration')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Current Account' })).toBeDisabled();

    mockUserService.updateUserRole.mockResolvedValueOnce({
      ...ENGINEER_USER,
      role: USER_ROLES.ADMIN,
    });

    await user.click(screen.getByRole('button', { name: 'Switch to ADMIN' }));
    expect(await screen.findByText('Confirm Role Update')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Update Role' }));

    expect(await screen.findByText(/Updated Alice SRE's role to ADMIN/i)).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Services' }));
    expect(await screen.findByRole('button', { name: '+ Register Service' })).toBeInTheDocument();
  });

  it('supports incident filtering, creation modal, strict lifecycle transitions, and timeline display', async () => {
    const user = userEvent.setup();
    setStoredToken('eng-token');
    mockAuthService.fetchCurrentUser.mockResolvedValue(ENGINEER_USER);

    const sampleIncident = {
      _id: 'inc-1',
      incidentId: 'INC-20261212-ABC123',
      title: 'Auth Gateway 502 Spike',
      description: 'Upstream socket errors across ingress pods.',
      severity: 'SEV-1',
      status: 'INVESTIGATING',
      affectedServices: [SAMPLE_SERVICE],
      reportedBy: ENGINEER_USER,
      assignedTo: ADMIN_USER,
      detectedAt: '2026-12-12T08:00:00.000Z',
      mitigatedAt: null,
      resolvedAt: null,
      postMortemCompleted: false,
    };

    mockIncidentService.fetchIncidents.mockResolvedValue({
      incidents: [sampleIncident],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    mockIncidentService.fetchIncidentById.mockResolvedValue(sampleIncident);
    mockIncidentService.fetchIncidentHistory.mockResolvedValue({ history: [] });

    renderWithRouter('/incidents');
    expect(await screen.findByText('INC-20261212-ABC123')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filter by severity'), 'SEV-1');
    await waitFor(() => {
      expect(mockIncidentService.fetchIncidents).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'SEV-1', page: 1 })
      );
    });

    await user.click(screen.getByRole('button', { name: '+ New Incident' }));
    expect(await screen.findByText('Report New Incident')).toBeInTheDocument();

    mockIncidentService.createIncident.mockResolvedValueOnce({
      ...sampleIncident,
      _id: 'inc-new',
      incidentId: 'INC-20261212-NEW999',
    });

    await user.type(screen.getByLabelText(/Incident Title/i), 'Cache cluster timeout');
    await user.type(
      screen.getByLabelText(/Description/i),
      'Redis cluster failing health checks in ap-south.'
    );
    const modal = screen.getByRole('dialog');
    await user.click(within(modal).getByRole('checkbox'));
    await user.click(within(modal).getByRole('button', { name: 'Create Incident' }));

    expect(await screen.findByText('Incident Lifecycle Timeline')).toBeInTheDocument();

    mockIncidentService.transitionIncidentStatus.mockResolvedValueOnce({
      ...sampleIncident,
      status: 'MITIGATED',
      mitigatedAt: '2026-12-12T09:00:00.000Z',
    });
    mockIncidentService.fetchIncidentById.mockResolvedValueOnce({
      ...sampleIncident,
      status: 'MITIGATED',
      mitigatedAt: '2026-12-12T09:00:00.000Z',
    });
    mockIncidentService.fetchIncidentHistory.mockResolvedValueOnce({
      history: [
        {
          _id: 'hist-1',
          previousStatus: 'INVESTIGATING',
          newStatus: 'MITIGATED',
          changedBy: ENGINEER_USER,
          changedAt: '2026-12-12T09:00:00.000Z',
          comment: 'Rolled back ingress chart',
        },
      ],
    });

    await user.type(
      screen.getByPlaceholderText(/Optional note for transitioning to MITIGATED/i),
      'Rolled back ingress chart'
    );
    await user.click(screen.getByRole('button', { name: 'Transition to MITIGATED' }));
    await user.click(screen.getByRole('button', { name: 'Mark MITIGATED' }));

    expect(await screen.findByText(/Rolled back ingress chart/)).toBeInTheDocument();
  });

  it('enforces RESOLVED-only post-mortem eligibility and ownership-based edit controls', async () => {
    const user = userEvent.setup();
    setStoredToken('eng-token');
    mockAuthService.fetchCurrentUser.mockResolvedValue(ENGINEER_USER);

    mockPostMortemService.fetchPostMortems.mockResolvedValue({
      postMortems: [
        {
          _id: 'pm-1',
          summary: 'Connection pool exhaustion caused gateway 503 outage.',
          createdBy: { _id: 'other-eng', name: 'Bob SRE', email: 'bob@example.com', role: 'ENGINEER' },
          incident: {
            _id: 'inc-res',
            incidentId: 'INC-20261210-PM0001',
            title: 'Database Pool Saturation',
            severity: 'SEV-1',
            status: 'RESOLVED',
          },
          createdAt: '2026-12-11T00:00:00.000Z',
        },
      ],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    mockIncidentService.fetchIncidents.mockResolvedValue({
      incidents: [],
      pagination: { page: 1, limit: 100, total: 0, totalPages: 1 },
    });

    renderWithRouter('/postmortems');
    expect(await screen.findByText('INC-20261210-PM0001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '+ Create Post-Mortem' }));
    expect(await screen.findByText('No eligible resolved incidents')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    mockPostMortemService.fetchPostMortemById.mockResolvedValueOnce({
      _id: 'pm-1',
      summary: 'Connection pool exhaustion caused gateway 503 outage.',
      rootCause: 'Missing maxPoolSize configuration.',
      businessImpact: '15% failed checkouts for 12 minutes.',
      resolutionSteps: 'Applied pool limits and restarted pods.',
      lessonsLearned: 'Need automated pool saturation alerts.',
      preventiveActions: 'Validate Helm DB config in CI.',
      createdBy: { _id: 'other-eng', name: 'Bob SRE', email: 'bob@example.com', role: 'ENGINEER' },
      incident: {
        _id: 'inc-res',
        incidentId: 'INC-20261210-PM0001',
        title: 'Database Pool Saturation',
        severity: 'SEV-1',
        status: 'RESOLVED',
        detectedAt: '2026-12-10T00:00:00.000Z',
        resolvedAt: '2026-12-10T00:30:00.000Z',
      },
      createdAt: '2026-12-11T00:00:00.000Z',
      updatedAt: '2026-12-11T00:00:00.000Z',
    });

    await user.click(screen.getByText('INC-20261210-PM0001'));
    expect(await screen.findByText('Missing maxPoolSize configuration.')).toBeInTheDocument();
    // Another engineer who did not create pm-1 cannot see Edit Post-Mortem button
    expect(screen.queryByRole('button', { name: 'Edit Post-Mortem' })).not.toBeInTheDocument();
  });
});
