/**
 * Tier vermitteln — 2-Schritt-Wizard.
 * Steps: 1) Reserviertes Tier auswählen → 2) Vermittlung bestätigen.
 * Reads: tiere (nur reservierte). Writes: tiere (vermittlungsstatus = vermittelt).
 * Composes: IntentWizardShell, EntitySelectStep, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldLookup } from '@/lib/journey';
import { useTierVermittelnFlow } from '@/lib/journey/flows/TierVermitteln';
import { tx } from '@/i18n';

export default function TierVermittelnPage() {
  const [step, setStep] = useState(1);
  const flow = useTierVermittelnFlow({
    steps: { tiere: 1 },
    where: {
      tiere: r => fieldLookup(r, 'vermittlungsstatus')?.key === 'reserviert',
    },
    items: {
      tiere: r => {
        const art = fieldLookup(r, 'tierart')?.label ?? '';
        const rasse = fieldText(r, 'rasse');
        return {
          id: r.id,
          title: fieldText(r, 'name'),
          subtitle: [art, rasse].filter(Boolean).join(' · '),
          status: fieldLookup(r, 'vermittlungsstatus') ?? undefined,
        };
      },
    },
  });

  return (
    <IntentWizardShell
      title={tx('Tier vermitteln')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Ein reserviertes Tier als vermittelt markieren — es verschwindet von der Webseite.'),
        needs: [tx('Ein Tier mit dem Status „reserviert“')],
      }}
    >
      <WizardStep label={tx('Tier')} description={tx('Welches reservierte Tier wurde vermittelt?')}>
        <EntitySelectStep
          {...flow.picks.tiere.select}
          {...flow.pick('tiere')}
          searchPlaceholder={tx('Name des Tieres …')}
          emptyText={tx('Kein Tier ist aktuell reserviert.')}
        />
      </WizardStep>
      <WizardStep label={tx('Prüfen')} description={tx('Stimmt alles? Dann setze das Tier auf vermittelt.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'vermittlungsstatus', label: tx('Neuer Status'), value: tx('Vermittelt') }]}
            whatHappensNext={tx('Das Tier wird als vermittelt gesetzt und von der Webseite entfernt.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          actions={{ copy: false, print: false }}
          next={[
            { label: tx('Weiteres Tier vermitteln'), onClick: () => { flow.reset(); setStep(1); } },
            { label: tx('Anfrage annehmen'), href: '#/intents/anfrage-annehmen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
          whatHappensNext={tx('Das Tier ist nicht mehr auf der Webseite sichtbar.')}
        />
      )}
    </IntentWizardShell>
  );
}
