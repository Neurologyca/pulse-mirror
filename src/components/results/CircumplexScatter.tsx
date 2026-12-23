import { useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import i18n from 'i18next'
import { useThemeStore } from '../../store/themeStore'
import { CircumplexDashboard } from '@neurologyca/circumplex'
import type { RawData } from '@neurologyca/circumplex'
import type { CircumplexPoint } from '../../lib/results/sessionResultsStore'
import type { PlaybackSync } from '../../engine2/results/playbackSync'
import { useCircumplexSync } from '../../engine2/results/useCircumplexSync'

interface Props {
  framePoints: CircumplexPoint[]
  dValence:    number | null
  intensity:   number | null
  /** Engine 2.0 results: keeps the temporal-evolution tab in step with the timeline playback. */
  sync?:       PlaybackSync
}

export default function CircumplexScatter({ framePoints, sync }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const circumplexSync = useCircumplexSync(rootRef, sync)
  const { t }     = useTranslation()
  const { theme } = useThemeStore()
  const isDark    = theme === 'dark'
  const stableLengthRef = useRef(-1)                                                
    const stableFramePointsRef = useRef<CircumplexPoint[]>([])                        
    if (framePoints.length !== stableLengthRef.current) {                             
      stableLengthRef.current = framePoints.length
      stableFramePointsRef.current = framePoints
    }

    const data = useMemo<RawData[]>(
      () => stableFramePointsRef.current
        .map((p, i) => ({
          segundo:              i,
          timestamp:            i,
          dvalence_valor_real:  p.x * 2 - 100,
          intensity_valor_real: p.y,
        }))
        .filter(d => isFinite(d.dvalence_valor_real) &&
  isFinite(d.intensity_valor_real)),
      [stableLengthRef.current]
    )

  if (framePoints.length === 0) {
    return (
      <div>
        <p className="text-sm font-semibold text-pulse-black mb-1">{t('circumplexTitle')}</p>
        <p className="text-pulse-grey text-sm text-center py-6">{t('noDataHeatmap')}</p>
      </div>
    )
  }
  return (
    <div ref={rootRef} className="w-full">
      <p className="text-sm font-semibold text-pulse-black mb-4">{t('circumplexTitle')}</p>
      <CircumplexDashboard
        data={data}
        locale={i18n.language === 'es' ? 'es' : 'en'}
        navBar={true}
        showIcons={false}
        visibleTabs={['snapshot','animation', 'heatmap', 'inspector']}
        showArrows={true}
        visibleAxis={true}
        axisAnnotations={true}
        sideBar={true}
        colorscale="turbo"
        width="100%"
        backgroundColor={isDark ? '#1E2333' : '#FFFFFF'}
        circumplexColor={isDark ? '#252D3D' : '#FFFFFF'}
        axisColor={isDark ? '#3A4258' : '#222A76'}
        circumplexShapesColor={isDark ? '#3A4258' : '#9AA3B5'}
        secundaryAxisColor={isDark ? '#2A3245' : '#BFC9DC'}
        titleTextColor={isDark ? '#EEF1FA' : '#0F172B'}
        animAccentColor={isDark ? '#4FC3F7' : '#222A76'}
        inspectorAccentColor={isDark ? '#4FC3F7' : '#222A76'}
        animationControlsBackgroundColor={isDark ? '#252D3D' : '#EEF0F7'}
        rangeSelectorBackgroundColor={isDark ? '#252D3D' : '#EEF0F7'}
        theme={isDark ? 'dark' : 'light'}
        // timestamp is the point index, not ms: show the index as the time.
        timeFormat={(_ts, i) => String(i)}
        onFrameChange={circumplexSync.onFrameChange}
        onTabChange={circumplexSync.onTabChange}
      />
    </div>
  )
}
