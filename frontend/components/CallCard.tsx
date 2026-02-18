
import React from 'react';
import { Call, DealMomentum, VibeCategory } from '../types';
import { useTheme } from '../App'; // Import useTheme
import VibeBadge from './VibeBadge'; // Import VibeBadge

interface CallCardProps {
  call: Call;
  onSelectCall: (call: Call) => void;
  isDetailedView?: boolean;
}

const getMomentumColor = (momentum: DealMomentum) => {
  switch (momentum) {
    case DealMomentum.INCREASING:
      return 'bg-[var(--color-momentum-increasing-bg)] text-[var(--color-momentum-increasing-text)]';
    case DealMomentum.COOLING:
      return 'bg-[var(--color-momentum-cooling-bg)] text-[var(--color-momentum-cooling-text)]';
    case DealMomentum.STABLE:
      return 'bg-[var(--color-momentum-stable-bg)] text-[var(--color-momentum-stable-text)]';
    case DealMomentum.NEW:
      return 'bg-[var(--color-momentum-new-bg)] text-[var(--color-momentum-new-text)]';
    default:
      return 'bg-[var(--color-border-default)] text-[var(--color-text-secondary)]';
  }
};

const CallCard: React.FC<CallCardProps> = ({ call, onSelectCall, isDetailedView = false }) => {
  const formattedDate = new Date(call.created_at).toLocaleString();
  const { theme } = useTheme(); // Use theme context for font styling

  // Removed local FONT_MAP, relying on global font set in App.tsx

  return (
    <div
      className={`bg-[var(--color-bg-card)] p-6 rounded-lg shadow-lg border transition-colors duration-300
        ${isDetailedView ? 'border-[var(--color-border-accent)]' : 'border-[var(--color-border-default)]'}
        ${!isDetailedView ? 'cursor-pointer hover:shadow-xl hover:bg-[var(--color-bg-card-hover)]' : ''}
        flex flex-col h-full`}
      onClick={!isDetailedView ? () => onSelectCall(call) : undefined}
      style={{ fontFamily: 'inherit' }}
    >
      <div className="flex justify-between items-start mb-4">
        <h3 className="text-xl font-bold text-[var(--color-text-primary)] truncate mr-4">{call.file_name}</h3>
        <span
          className={`px-3 py-1 text-xs font-semibold rounded-full ${getMomentumColor(
            call.deal_momentum
          )} flex-shrink-0`}
        >
          {call.deal_momentum}
        </span>
      </div>
      <p className="text-sm text-[var(--color-text-secondary)] mb-1">Analyzed: {formattedDate}</p>
      {call.customer_name && (
        <p className="text-sm text-[var(--color-text-secondary)] mb-1">Customer: <span className="font-medium text-[var(--color-text-primary)]">{call.customer_name}</span></p>
      )}
      {call.meeting_name && (
        <p className="text-sm text-[var(--color-text-secondary)] mb-4">Meeting: <span className="font-medium text-[var(--color-text-primary)]">{call.meeting_name}</span></p>
      )}

      {!isDetailedView && (
        <div className="flex flex-col flex-grow"> {/* Added flex-grow */}
          <p className="text-[var(--color-text-primary)] line-clamp-3 mb-4 flex-grow">{call.transcription}</p>
          <div className="mt-4 pt-4 border-t border-[var(--color-border-default)] text-sm">
            <p className="font-semibold text-[var(--color-text-primary)] mb-2">Key Vibe:</p>
            {/* Using VibeBadge component */}
            <VibeBadge category={call.vibe_category} summary={call.vibe_summary} className="text-sm" />
          </div>
        </div>
      )}

      {isDetailedView && (
        <div className="space-y-6">
          <div>
            <h4 className="font-semibold text-lg text-[var(--color-primary)] mb-2">Transcription</h4>
            <p className="text-[var(--color-text-primary)] bg-[var(--color-bg-body)] p-3 rounded-md border border-[var(--color-border-default)] whitespace-pre-wrap">
              {call.transcription}
            </p>
            <a
              href={call.file_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-[var(--color-primary)] hover:text-[var(--color-primary-dark)] text-sm"
            >
              Listen to Audio
            </a>
          </div>

          <div>
            <h4 className="font-semibold text-lg text-[var(--color-primary)] mb-2">BANT Analysis (Golden Trio)</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[var(--color-bg-body)] p-3 rounded-md border border-[var(--color-border-default)]">
                <p className="text-sm font-medium text-[var(--color-text-secondary)]">Budget:</p>
                <p className="text-[var(--color-text-primary)] font-medium">{call.bant_budget || 'Not discussed'}</p>
              </div>
              <div className="bg-[var(--color-bg-body)] p-3 rounded-md border border-[var(--color-border-default)]">
                <p className="text-sm font-medium text-[var(--color-text-secondary)]">Authority:</p>
                <p className="text-[var(--color-text-primary)] font-medium">{call.bant_authority || 'Not discussed'}</p>
              </div>
              <div className="bg-[var(--color-bg-body)] p-3 rounded-md border border-[var(--color-border-default)]">
                <p className="text-sm font-medium text-[var(--color-text-secondary)]">Need:</p>
                <p className="text-[var(--color-text-primary)] font-medium">{call.bant_need || 'Not discussed'}</p>
              </div>
              <div className="bg-[var(--color-bg-body)] p-3 rounded-md border border-[var(--color-border-default)]">
                <p className="text-sm font-medium text-[var(--color-text-secondary)]">Timeline:</p>
                <p className="text-[var(--color-text-primary)] font-medium">{call.bant_timeline || 'Not discussed'}</p>
              </div>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-lg text-[var(--color-primary)] mb-2">Vibe Engine Summary</h4>
            <p className="text-[var(--color-text-primary)] bg-[var(--color-bg-body)] p-3 rounded-md border border-[var(--color-border-default)] whitespace-pre-wrap">
              {call.vibe_summary}
            </p>
            <div className="mt-2">
              <VibeBadge category={call.vibe_category} summary={call.vibe_summary} className="text-sm" />
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-lg text-[var(--color-primary)] mb-2">Deal Arc Momentum</h4>
            <span
              className={`inline-block px-4 py-2 text-base font-semibold rounded-full ${getMomentumColor(
                call.deal_momentum
              )}`}
            >
              {call.deal_momentum}
            </span>
            <p className="mt-2 text-[var(--color-text-secondary)] text-sm">
              This momentum is assessed by BohemAI comparing this call's insights with recent historical interactions.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default CallCard;