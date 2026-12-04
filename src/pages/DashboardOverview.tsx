import { useMemo, useState } from 'react';
import { IconInbox, IconPaw, IconCalendarEvent, IconQrcode, IconPlus, IconHeartHandshake } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, countOf } from '@/config/plan';
import type { Tiere } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { lookupKey } from '@/lib/formatters';
import { tx, appLabel } from '@/i18n';
import { useClock, gruss, namen } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { KanbanWidget, type KanbanCard } from '@/components/widgets/KanbanWidget';
import { RecordDoorLink } from '@/components/widgets/RecordDoorLink';
import { TiereWebseiteQr } from '@/components/widgets/JoinQr';
import { Button } from '@/components/ui/button';

const CLOSED = ['angenommen', 'abgelehnt'];

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { tiere } = data;
  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type === 'tiere' && lookupKey(top.record.fields.vermittlungsstatus) === 'reserviert') {
        const go = flowActionFor('tiere', 'vermittlungsstatus', top.record.record_id, 'vermittelt');
        return go ? { label: tx('Als vermittelt abschließen'), onClick: go } : undefined;
      }
      if (top.type === 'adoptionsanfragen' && !CLOSED.includes(lookupKey(top.record.fields.anfragestatus) ?? 'neu')) {
        const go = flowActionFor('adoptionsanfragen', 'anfragestatus', top.record.record_id, 'angenommen');
        return go ? { label: tx('Anfrage annehmen'), onClick: go } : undefined;
      }
      return undefined;
    },
  });
  const anfragen = crud.enriched.adoptionsanfragen;
  const clock = useClock();
  const [filter, setFilter] = useState<'all' | 'ohne' | 'mit'>('all');
  const [qrTier, setQrTier] = useState<string>('');

  const statusOf = (a: { fields: { anfragestatus?: { key: string; label: string } } }) => lookupKey(a.fields.anfragestatus) ?? 'neu';
  const offene = useMemo(() => anfragen.filter(a => !CLOSED.includes(statusOf(a))), [anfragen]);
  const neue = useMemo(() => anfragen.filter(a => statusOf(a) === 'neu'), [anfragen]);
  const besuche = useMemo(() => anfragen.filter(a => statusOf(a) === 'besuch_vereinbart'), [anfragen]);

  const offeneProTier = useMemo(() => {
    const m = new Map<string, number>();
    offene.forEach(a => {
      const id = extractRecordId(a.fields.tier);
      if (id) m.set(id, (m.get(id) ?? 0) + 1);
    });
    return m;
  }, [offene]);

  const vermittelbar = tiere.filter(t => lookupKey(t.fields.vermittlungsstatus) === 'vermittelbar');
  const ohneAnfrage = vermittelbar.filter(t => !offeneProTier.get(t.record_id));
  const mitAnfrage = tiere.filter(t => ['vermittelbar', 'reserviert'].includes(lookupKey(t.fields.vermittlungsstatus) ?? '') && offeneProTier.get(t.record_id));
  const reserviert = tiere.filter(t => lookupKey(t.fields.vermittlungsstatus) === 'reserviert');

  const visibleTiere = tiere.filter(t =>
    filter === 'ohne' ? ohneAnfrage.includes(t) : filter === 'mit' ? mitAnfrage.includes(t) : true);

  const columns = (LOOKUP_OPTIONS['tiere']?.['vermittlungsstatus'] ?? []).map(o => ({ key: o.key, label: o.label }));
  const cards: KanbanCard[] = visibleTiere.map(t => {
    const n = offeneProTier.get(t.record_id) ?? 0;
    return {
      id: t.record_id,
      column: lookupKey(t.fields.vermittlungsstatus) ?? '',
      title: t.fields.name ?? '—',
      subtitle: [t.fields.tierart?.label, n > 0 ? countOf('adoptionsanfragen', n, appLabel('adoptionsanfragen')) : null].filter(Boolean).join(' · '),
      tone: n > 0 ? 'primary' : 'default',
    };
  });

  const tierName = (id?: string | null) => tiere.find(t => t.record_id === id)?.fields.name ?? '';
  const qrOptions = tiere.filter(t => ['vermittelbar', 'reserviert'].includes(lookupKey(t.fields.vermittlungsstatus) ?? ''));
  const qrId = qrTier || qrOptions[0]?.record_id || '';

  const accept = (id: string) => flowActionFor('adoptionsanfragen', 'anfragestatus', id, 'angenommen');

  const heroAction = () => {
    const a = neue[0];
    const go = accept(a.record_id);
    return go ? { label: tx('Anfrage annehmen'), onClick: go } : { label: tx('Anfrage ansehen'), onClick: () => crud.adoptionsanfragen.openDetail(a) };
  };

  const context = neue.length > 0
    ? tx`${namen(neue.map(a => a.fields.vorname ?? ''))} möchte ein Tier aufnehmen — neue Anfragen warten auf dich.`
    : reserviert.length > 0
      ? tx`${namen(reserviert.map(t => t.fields.name ?? ''))} ist reserviert und wartet auf die Vermittlung.`
      : ohneAnfrage.length > 0
        ? tx`${namen(ohneAnfrage.map(t => t.fields.name ?? ''))} sucht noch ein Zuhause.`
        : tx`Alles ruhig im Tierheim.`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">{gruss(clock)}</h1>
          <p className="text-muted-foreground">{context}</p>
        </div>
        {crud.tiere.canWrite && (
          <Button onClick={() => crud.tiere.openCreate({ vermittlungsstatus: 'in_pflege' })}>
            <IconPlus size={16} className="shrink-0" />
            <span className="ml-1">{tx('Neues Tier')}</span>
          </Button>
        )}
      </div>

      <DashboardGrid
        variant="wide"
        hero={neue.length > 0 && (
          <HeroBanner icon={<IconInbox size={18} />} tone="primary" action={heroAction()}>
            <b>{namen(neue.map(a => `${a.fields.vorname ?? ''} (${a.tierName})`))}</b>{' '}
            {neue.length === 1 ? tx`hat eine neue Adoptionsanfrage gestellt.` : tx`haben neue Adoptionsanfragen gestellt.`}
          </HeroBanner>
        )}
        kpis={
          <StatStrip>
            <StatStripItem
              title={tx('Vermittelbar ohne Anfrage')}
              value={ohneAnfrage.length}
              icon={<IconPaw size={18} className="text-muted-foreground" />}
              tone={ohneAnfrage.length > 0 ? 'warning' : 'default'}
              onClick={() => setFilter(f => (f === 'ohne' ? 'all' : 'ohne'))}
              active={filter === 'ohne'}
            />
            <StatStripItem
              title={tx('Tiere mit offenen Anfragen')}
              value={mitAnfrage.length}
              icon={<IconHeartHandshake size={18} className="text-muted-foreground" />}
              onClick={() => setFilter(f => (f === 'mit' ? 'all' : 'mit'))}
              active={filter === 'mit'}
            />
          </StatStrip>
        }
        primary={
          <KanbanWidget
            cards={cards}
            columns={columns}
            defaultCollapsed={['vermittelt']}
            onCardClick={c => {
              const t = tiere.find(x => x.record_id === c.id);
              if (t) crud.tiere.openDetail(t);
            }}
            onAddCard={crud.tiere.canWrite ? col => crud.tiere.openCreate({ vermittlungsstatus: col }) : undefined}
          />
        }
        aside={
          <>
            <WorkList
              title={tx('Besuche vereinbart')}
              icon={<IconCalendarEvent size={16} />}
              items={besuche.map(a => {
                const go = accept(a.record_id);
                return {
                  id: a.record_id,
                  title: `${a.fields.vorname ?? ''} ${a.fields.nachname ?? ''}`.trim(),
                  secondLine: <span className="text-muted-foreground">{a.tierName}</span>,
                  action: go ? { label: tx('Annehmen'), onClick: go } : undefined,
                };
              })}
              onItemClick={id => { const a = anfragen.find(x => x.record_id === id); if (a) crud.adoptionsanfragen.openDetail(a); }}
              empty={{ text: neue.length > 0 ? tx`Noch kein Besuch vereinbart — ${neue.length} neue Anfragen warten.` : tx`Noch kein Besuch vereinbart.` }}
            />
            <WorkList
              title={tx('Anfragen pro Tier')}
              icon={<IconInbox size={16} />}
              items={[...mitAnfrage]
                .sort((a, b) => (offeneProTier.get(b.record_id) ?? 0) - (offeneProTier.get(a.record_id) ?? 0))
                .map((t: Tiere) => {
                  const go = lookupKey(t.fields.vermittlungsstatus) === 'reserviert'
                    ? flowActionFor('tiere', 'vermittlungsstatus', t.record_id, 'vermittelt') : null;
                  return {
                    id: t.record_id,
                    title: t.fields.name ?? '—',
                    secondLine: (
                      <>
                        <span className="font-medium text-primary">{countOf('adoptionsanfragen', offeneProTier.get(t.record_id) ?? 0, appLabel('adoptionsanfragen'))}</span>
                        <span className="text-muted-foreground"> · {t.fields.vermittlungsstatus?.label}</span>
                      </>
                    ),
                    action: go ? { label: tx('Vermitteln'), onClick: go } : undefined,
                  };
                })}
              onItemClick={id => { const t = tiere.find(x => x.record_id === id); if (t) crud.tiere.openDetail(t); }}
              empty={{ text: tx`Keine offenen Anfragen.` }}
            />
            <div className="overflow-hidden rounded-xl border bg-card p-4 space-y-3 min-w-0">
              <div className="flex items-center gap-2 font-medium">
                <IconQrcode size={16} className="shrink-0" />
                <span>{tx('Link & QR-Code pro Tier')}</span>
              </div>
              {qrOptions.length === 0 ? (
                <p className="text-sm text-muted-foreground">{tx('Sobald ein Tier vermittelbar ist, bekommt es hier seinen QR-Code für den Zwinger.')}</p>
              ) : (
                <>
                  <select
                    className="w-full rounded-md border bg-background px-2 py-1.5 text-sm"
                    value={qrId}
                    onChange={e => setQrTier(e.target.value)}
                  >
                    {qrOptions.map(t => <option key={t.record_id} value={t.record_id}>{t.fields.name}</option>)}
                  </select>
                  <RecordDoorLink page="adoptionsanfrage" recordId={qrId} qr />
                  <p className="text-xs text-muted-foreground">{tx`Anfrageseite für ${tierName(qrId)} — für den Zettel am Zwinger.`}</p>
                </>
              )}
              <div className="border-t pt-3 space-y-2">
                <p className="text-sm font-medium">{tx('Tierliste für die Webseite')}</p>
                <TiereWebseiteQr />
              </div>
            </div>
          </>
        }
      />
      {crud.surfaces}
    </div>
  );
}
