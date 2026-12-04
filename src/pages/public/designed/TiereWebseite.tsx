// Generated from the plan — the page „tiere-webseite“: its workings are the hook, its look the block list.
import { DesignedPage, type BlockDrawers } from '@/components/public/DesignedPage';
import { DesignedList } from '@/components/public/DesignedList';
import { PAGE_BLOCKS } from '@/config/designs';
import { useTiereWebseitePage } from '@/lib/journey/pages/TiereWebseite';

// the drawers of the block types this page has — nothing else is loaded with it
const DRAW = { list: DesignedList } as unknown as BlockDrawers;

export default function TiereWebseite() {
  return <DesignedPage slug="tiere-webseite" blocks={PAGE_BLOCKS['tiere-webseite']} page={useTiereWebseitePage()} draw={DRAW} />;
}
