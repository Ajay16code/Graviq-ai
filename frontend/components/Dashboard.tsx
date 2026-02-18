
import React, { useMemo } from 'react'; // Import useMemo
import { useAuth, useTheme } from '../App';
import { Call, Customer, Meeting, DealMomentum, VibeCategory, CustomerCategory } from '../types';
import { PieChartIcon, LineChartIcon, UsersIcon, CalendarIcon, ListBulletIcon, InfoCircleIcon, CustomersIcon, MeetingsIcon, HistoryIcon, ArrowTrendingUpIcon } from './Icons';
import VibeBadge from './VibeBadge'; // Import VibeBadge
import { getOverallDealMomentumArc, getOverallVibeArc } from '../utils/arcHelpers'; // NEW: Import arc helpers

interface DashboardProps {
  customers: Customer[];
  meetings: Meeting[];
  calls: Call[];
  onShowInfo: () => void; // New prop to trigger info popup
  isDashboardContentLoading: boolean; // Renamed from isLoadingData for clarity
}

// Helper to categorize customer based on their call history (NEW)
function categorizeCustomer(customer: Customer, customerCalls: Call[]): CustomerCategory {
  if (customerCalls.length === 0) {
    return CustomerCategory.GENERAL; // Not enough data
  }

  const vibeCounts = customerCalls.reduce((acc, call) => {
    // Ensure call.vibe_category is a valid VibeCategory, default to UNKNOWN if not
    const vibeCategory: VibeCategory = Object.values(VibeCategory).includes(call.vibe_category as VibeCategory)
      ? call.vibe_category
      : VibeCategory.UNKNOWN;
    
    acc[vibeCategory] = (acc[vibeCategory] || 0) + 1;
    return acc;
  }, {} as Record<VibeCategory, number>);

  const totalCalls = customerCalls.length;
  const positivePercentage = (vibeCounts[VibeCategory.POSITIVE] || 0) / totalCalls;
  const negativePercentage = (vibeCounts[VibeCategory.NEGATIVE] || 0) / totalCalls;

  if (totalCalls >= 2 && positivePercentage > 0.6) { // More than 60% positive calls and at least 2 calls
    return CustomerCategory.ENTHUSIASTIC;
  }
  if (totalCalls >= 1 && positivePercentage > 0.3 && negativePercentage < 0.2) { // Some positive, not too much negative
    return CustomerCategory.POTENTIAL;
  }
  if (totalCalls >= 2 && negativePercentage > 0.5) { // More than 50% negative calls and at least 2 calls
    return CustomerCategory.NEEDS_ATTENTION;
  }

  return CustomerCategory.GENERAL; // Default for others or insufficient data
}

const getCustomerCategoryColors = (category: CustomerCategory) => {
  switch (category) {
    case CustomerCategory.ENTHUSIASTIC:
      return 'border-[var(--color-customer-enthusiastic-border)] bg-[var(--color-customer-enthusiastic-bg)] text-[var(--color-customer-enthusiastic-text)]';
    case CustomerCategory.POTENTIAL:
      return 'border-[var(--color-customer-potential-border)] bg-[var(--color-customer-potential-bg)] text-[var(--color-customer-potential-text)]';
    case CustomerCategory.NEEDS_ATTENTION:
      return 'border-[var(--color-customer-needs-attention-border)] bg-[var(--color-customer-needs-attention-bg)] text-[var(--color-customer-needs-attention-text)]';
    case CustomerCategory.GENERAL:
    default:
      return 'border-[var(--color-customer-general-border)] bg-[var(--color-customer-general-bg)] text-[var(--color-customer-general-text)]';
  }
};


const Dashboard: React.FC<DashboardProps> = ({ customers, meetings, calls, onShowInfo, isDashboardContentLoading }) => {
  const { profile } = useAuth();
  const { theme } = useTheme(); // Now only using theme, font is global via body

  // Basic Metrics
  const totalCustomers = customers.length;
  const totalMeetings = meetings.length;
  const totalCalls = calls.length;

  // Determine if the dashboard is empty (only if not loading)
  const isEmptyDashboard = !isDashboardContentLoading && totalCustomers === 0 && totalMeetings === 0 && totalCalls === 0;

  // Deal Momentum Distribution
  const momentumCounts = calls.reduce((acc, call) => {
    acc[call.deal_momentum] = (acc[call.deal_momentum] || 0) + 1;
    return acc;
  }, {} as Record<DealMomentum, number>);

  // Vibe Distribution (using VibeCategory now)
  const vibeCounts = calls.reduce((acc, call) => {
    // Ensure call.vibe_category is a valid VibeCategory, default to UNKNOWN if not
    const vibeCategory: VibeCategory = Object.values(VibeCategory).includes(call.vibe_category as VibeCategory)
      ? call.vibe_category
      : VibeCategory.UNKNOWN;
    acc[vibeCategory] = (acc[vibeCategory] || 0) + 1;
    return acc;
  }, {} as Record<VibeCategory, number>);

  // Meetings and Calls per Customer + Customer Category + Arc Summaries
  const customerInsights = useMemo(() => {
    return customers.map(customer => {
      const customerCalls = calls
        .filter(call => call.customer_id === customer.id)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()); // Sort for arc calculation
      
      const uniqueMeetingIdsForCustomer = new Set<string>();
      customerCalls.forEach(call => {
        if (call.meeting_id) {
          uniqueMeetingIdsForCustomer.add(call.meeting_id);
        }
      });

      const customerVibeCounts = customerCalls.reduce((acc, call) => {
        const vibeCategory: VibeCategory = Object.values(VibeCategory).includes(call.vibe_category as VibeCategory)
          ? call.vibe_category
          : VibeCategory.UNKNOWN;
        acc[vibeCategory] = (acc[vibeCategory] || 0) + 1;
        return acc;
      }, {} as Record<VibeCategory, number>);

      const customerCategory = categorizeCustomer(customer, customerCalls);
      const overallMomentumArc = getOverallDealMomentumArc(customerCalls); // NEW
      const overallVibeArc = getOverallVibeArc(customerCalls); // NEW

      return {
        customerName: customer.name,
        meetingCount: uniqueMeetingIdsForCustomer.size,
        callCount: customerCalls.length,
        vibeBreakdown: customerVibeCounts,
        customerCategory, // Include customer category
        overallMomentumArc, // NEW
        overallVibeArc, // NEW
      };
    });
  }, [customers, calls]);

  // Skeleton Loader for Metrics Card
  const MetricsCardSkeleton = () => (
    <div className="bg-[var(--color-bg-card)] p-6 rounded-lg shadow-lg border border-[var(--color-border-default)] flex items-center justify-between animate-pulse">
      <div>
        <div className="h-4 bg-[var(--color-border-default)] rounded w-24 mb-2"></div>
        <div className="h-8 bg-[var(--color-border-default)] rounded w-16"></div>
      </div>
      <div className="w-10 h-10 bg-[var(--color-border-default)] rounded-full"></div>
    </div>
  );

  // Skeleton Loader for List Section
  const ListSectionSkeleton = () => (
    <div className="bg-[var(--color-bg-card)] p-6 rounded-lg shadow-lg border border-[var(--color-border-default)] animate-pulse">
      <div className="h-6 bg-[var(--color-border-default)] rounded w-3/4 mb-4"></div>
      <ul className="space-y-2">
        {[...Array(3)].map((_, i) => (
          <li key={i} className="flex justify-between items-center">
            <div className="h-4 bg-[var(--color-border-default)] rounded w-1/3"></div>
            <div className="h-4 bg-[var(--color-border-default)] rounded w-1/5"></div>
          </li>
        ))}
      </ul>
    </div>
  );

  // Skeleton Loader for Customer Insight Card (UPDATED for arc)
  const CustomerInsightCardSkeleton = () => (
    <div className="bg-[var(--color-bg-body)] p-4 rounded-md border border-[var(--color-border-default)] animate-pulse">
      <div className="h-6 bg-[var(--color-border-default)] rounded w-2/3 mb-2"></div>
      <div className="h-4 bg-[var(--color-border-default)] rounded w-1/2 mb-1"></div>
      <div className="h-4 bg-[var(--color-border-default)] rounded w-1/2 mb-4"></div>
      <div className="mt-2 pt-2 border-t border-[var(--color-border-default)]">
        <div className="h-4 bg-[var(--color-border-default)] rounded w-3/4 mb-2"></div>
        <div className="h-3 bg-[var(--color-border-default)] rounded w-2/3 mb-1"></div> {/* Arc summary 1 */}
        <div className="h-3 bg-[var(--color-border-default)] rounded w-2/3"></div> {/* Arc summary 2 */}
      </div>
    </div>
  );

  if (isDashboardContentLoading) {
    return (
      <div className="p-8 space-y-8" style={{ fontFamily: 'inherit' }}>
        {/* Overview Metrics Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <MetricsCardSkeleton />
          <MetricsCardSkeleton />
          <MetricsCardSkeleton />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Deal Momentum Distribution Skeleton */}
          <ListSectionSkeleton />

          {/* Overall Vibe Summary Skeleton */}
          <ListSectionSkeleton />
        </div>

        {/* Customer Insights Skeleton */}
        <div className="bg-[var(--color-bg-card)] p-6 rounded-lg shadow-lg border border-[var(--color-border-default)]">
          <div className="h-6 bg-[var(--color-border-default)] rounded w-1/4 mb-4 animate-pulse"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <CustomerInsightCardSkeleton key={i} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8" style={{ fontFamily: 'inherit' }}>
      {isEmptyDashboard ? (
        <div className="bg-[var(--color-bg-card)] p-8 rounded-lg shadow-lg border border-[var(--color-border-accent)] text-center max-w-2xl mx-auto my-12 animate-fade-in-scale-up">
          <InfoCircleIcon className="w-16 h-16 text-[var(--color-primary)] mx-auto mb-4" />
          <h3 className="text-2xl font-semibold text-[var(--color-text-primary)] mb-3">Your Dashboard is Empty!</h3>
          <p className="text-lg text-[var(--color-text-secondary)] mb-6">
            It looks like you haven't uploaded any calls or added any customers/meetings yet.
          </p>
          <p className="text-[var(--color-text-primary)] mb-6">
            Click the <InfoCircleIcon className="w-5 h-5 inline-block mx-1 align-text-bottom" /> icon in the Navbar for guidance on how to get started,
            or use the "Upload New Audio File" button to analyze your first call!
          </p>
          <button
            onClick={onShowInfo}
            className="px-6 py-3 bg-[var(--color-primary)] text-white font-medium rounded-md shadow-sm hover:bg-[var(--color-primary-dark)] transition-colors duration-200"
            style={{ fontFamily: 'inherit' }}
          >
            Show Me How to Get Started!
          </button>
        </div>
      ) : (
        <>
          {/* Overview Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-[var(--color-bg-card)] p-6 rounded-lg shadow-lg border border-[var(--color-border-default)] flex items-center justify-between">
              <div>
                <p className="text-sm text-[var(--color-text-secondary)]">Total Customers</p>
                <p className="text-3xl font-bold text-[var(--color-text-primary)]">{totalCustomers}</p>
              </div>
              <CustomersIcon className="w-10 h-10 text-[var(--color-primary)] opacity-70" />
            </div>
            <div className="bg-[var(--color-bg-card)] p-6 rounded-lg shadow-lg border border-[var(--color-border-default)] flex items-center justify-between">
              <div>
                <p className="text-sm text-[var(--color-text-secondary)]">Total Meetings</p>
                <p className="text-3xl font-bold text-[var(--color-text-primary)]">{totalMeetings}</p>
              </div>
              <MeetingsIcon className="w-10 h-10 text-[var(--color-primary)] opacity-70" />
            </div>
            <div className="bg-[var(--color-bg-card)] p-6 rounded-lg shadow-lg border border-[var(--color-border-default)] flex items-center justify-between">
              <div>
                <p className="text-sm text-[var(--color-text-secondary)]">Total Calls Analyzed</p>
                <p className="text-3xl font-bold text-[var(--color-text-primary)]">{totalCalls}</p>
              </div>
              <HistoryIcon className="w-10 h-10 text-[var(--color-primary)] opacity-70" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Deal Momentum Distribution */}
            <div className="bg-[var(--color-bg-card)] p-6 rounded-lg shadow-lg border border-[var(--color-border-default)]">
              <h3 className="text-2xl font-semibold text-[var(--color-text-primary)] mb-4 flex items-center">
                <ArrowTrendingUpIcon className="w-6 h-6 mr-2 text-[var(--color-primary)]" />
                Deal Momentum Distribution
              </h3>
              {totalCalls === 0 ? (
                <p className="text-[var(--color-text-secondary)]">No calls to analyze momentum.</p>
              ) : (
                <ul className="space-y-2">
                  {Object.entries(momentumCounts).map(([momentum, count]) => (
                    <li key={momentum} className="flex justify-between items-center text-[var(--color-text-primary)]">
                      <span className="font-medium">{momentum}:</span>
                      {/* Fix: Added explicit cast to number for `count` to satisfy TypeScript */}
                      <span className="text-lg">{count} calls ({totalCalls > 0 ? (((count as number) / totalCalls) * 100).toFixed(1) : '0'}%)</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Overall Vibe Summary */}
            <div className="bg-[var(--color-bg-card)] p-6 rounded-lg shadow-lg border border-[var(--color-border-default)]">
              <h3 className="text-2xl font-semibold text-[var(--color-text-primary)] mb-4 flex items-center">
                <PieChartIcon className="w-6 h-6 mr-2 text-[var(--color-primary)]" />
                Overall Vibe Summary
              </h3>
              {totalCalls === 0 ? (
                <p className="text-[var(--color-text-secondary)]">No calls to summarize vibe.</p>
              ) : (
                <ul className="space-y-2">
                  {/* Iterate over VibeCategory for consistent order and display all categories */}
                  {Object.values(VibeCategory).map(category => {
                    const count = vibeCounts[category] || 0;
                    return (
                      <li key={category} className="flex justify-between items-center text-[var(--color-text-primary)]">
                        <span className="font-medium">{category}:</span>
                        <span className="text-lg">{count} calls ({totalCalls > 0 ? ((count / totalCalls) * 100).toFixed(1) : '0'}%)</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Customer Insights */}
          <div className="bg-[var(--color-bg-card)] p-6 rounded-lg shadow-lg border border-[var(--color-border-default)]">
            <h3 className="text-2xl font-semibold text-[var(--color-text-primary)] mb-4 flex items-center">
              <CustomersIcon className="w-6 h-6 mr-2 text-[var(--color-primary)]" />
              Customer Insights
            </h3>
            {totalCustomers === 0 ? (
              <p className="text-[var(--color-text-secondary)]">No customers to display insights for. Add one via Customer Management.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {customerInsights.map((insight) => (
                  <div key={insight.customerName} className={`p-4 rounded-md border-2 ${getCustomerCategoryColors(insight.customerCategory)}`}>
                    <p className="text-lg font-bold mb-2 flex items-center">
                       {insight.customerCategory === CustomerCategory.ENTHUSIASTIC && <ArrowTrendingUpIcon className="w-5 h-5 mr-2" />}
                       {insight.customerCategory === CustomerCategory.POTENTIAL && <ListBulletIcon className="w-5 h-5 mr-2" />}
                       {insight.customerCategory === CustomerCategory.NEEDS_ATTENTION && <InfoCircleIcon className="w-5 h-5 mr-2" />}
                       {insight.customerCategory === CustomerCategory.GENERAL && <UsersIcon className="w-5 h-5 mr-2" />}
                      {insight.customerName}
                    </p>
                    <p className="text-sm">Meetings: <span className="font-medium">{insight.meetingCount}</span></p>
                    <p className="text-sm">Calls: <span className="font-medium">{insight.callCount}</span></p>
                    {insight.callCount > 0 && (
                      <div className="mt-2 pt-2 border-t border-[var(--color-border-default)]">
                        <p className="text-sm font-semibold mb-1">Call Vibe Breakdown:</p>
                        <ul className="list-disc list-inside text-xs">
                          {Object.entries(insight.vibeBreakdown).map(([vibe, count]) => (
                            <li key={`${insight.customerName}-${vibe}`}>{vibe}: {count}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                     <div className="mt-2 pt-2 border-t border-[var(--color-border-default)]">
                      <p className="text-xs font-bold uppercase tracking-wider">Category:</p>
                      <p className="text-sm font-semibold">{insight.customerCategory}</p>
                    </div>
                    {/* NEW: Display Arc Summaries */}
                    <div className="mt-2 pt-2 border-t border-[var(--color-border-default)]">
                      <p className="text-xs font-bold uppercase tracking-wider mb-1">Overall Trends:</p>
                      <p className="text-sm text-[var(--color-text-secondary)]">{insight.overallMomentumArc}</p>
                      <p className="text-sm text-[var(--color-text-secondary)]">{insight.overallVibeArc}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default Dashboard;