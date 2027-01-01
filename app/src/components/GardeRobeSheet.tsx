import React, { useMemo, useState } from 'react';
import { Ban, Check, Crown, Shirt, Sparkles } from 'lucide-react';
import type {
  AccessoireJoueurId,
  ChapeauJoueurId,
  TenueJoueurId,
  VillageoisAvatarConfig,
} from '../api/types';
import { CHAPEAUX_CATALOG } from '../poc/scene/village/chapeaux.js';
import { OBJETS_CATALOG } from '../poc/scene/village/objets.js';
import { TENUES_JOUEUR } from '../poc/scene/village/tenues.js';
import { getWardrobeThumbUrl } from '../poc/scene/village/wardrobeThumbRenderer.js';
import { sound } from '../poc/sound.js';
import { BoutonFermer } from '../ui';

type CategorieGardeRobe = 'tenue' | 'chapeau' | 'accessoire';

export interface GardeRobeSheetProps {
  open: boolean;
  draft: VillageoisAvatarConfig;
  isDirty: boolean;
  saving: boolean;
  onChange: (patch: Partial<VillageoisAvatarConfig>) => void;
  onSave: () => void;
  onClose: () => void;
}

function WardrobeItemThumb({
  categorie,
  itemId,
}: {
  categorie: CategorieGardeRobe;
  itemId: string | null;
}) {
  const thumbUrl = useMemo(
    () => getWardrobeThumbUrl(categorie, itemId),
    [categorie, itemId],
  );

  if (!thumbUrl) {
    return (
      <span className="ilec-wardrobe__badge ilec-wardrobe__badge--muted" aria-hidden="true">
        <Ban size={18} strokeWidth={2.3} />
      </span>
    );
  }

  return (
    <span className="ilec-wardrobe__badge ilec-wardrobe__badge--model" aria-hidden="true">
      <img
        src={thumbUrl}
        alt=""
        className="ilec-wardrobe__model-img"
        width={44}
        height={44}
        draggable={false}
      />
    </span>
  );
}

export function GardeRobeSheet({
  open,
  draft,
  isDirty,
  saving,
  onChange,
  onSave,
  onClose,
}: GardeRobeSheetProps) {
  const [categorie, setCategorie] = useState<CategorieGardeRobe>('tenue');

  if (!open) return null;

  const tenueActuelle =
    TENUES_JOUEUR.find((t) => t.id === draft.tenue)?.nom ?? 'Sans tenue';
  const chapeauActuel =
    CHAPEAUX_CATALOG.find((h) => h.id === (draft.chapeau ?? null))?.nom ?? 'Aucun';
  const accessoireActuel =
    OBJETS_CATALOG.find((o) => o.id === (draft.accessoire ?? null))?.nom ?? 'Aucun';

  const tabs: Array<{
    id: CategorieGardeRobe;
    label: string;
    actuel: string;
    Icon: typeof Shirt;
  }> = [
    { id: 'tenue', label: 'Tenue', actuel: tenueActuelle, Icon: Shirt },
    { id: 'chapeau', label: 'Chapeau', actuel: chapeauActuel, Icon: Crown },
    { id: 'accessoire', label: 'Accessoire', actuel: accessoireActuel, Icon: Sparkles },
  ];

  const activeTab = tabs.find((t) => t.id === categorie) ?? tabs[0];

  const renderCard = (
    key: string,
    itemId: string | null,
    nom: string,
    hint: string | undefined,
    selected: boolean,
    onSelect: () => void,
  ) => {
    return (
      <button
        key={key}
        type="button"
        aria-pressed={selected}
        className={`ilec-wardrobe__item${selected ? ' ilec-wardrobe__item--selected' : ''}`}
        onClick={onSelect}
      >
        <WardrobeItemThumb categorie={categorie} itemId={itemId} />
        <span className="ilec-wardrobe__item-text">
          <span className="ilec-wardrobe__item-name">{nom}</span>
          <span className={`ilec-wardrobe__item-hint${selected ? ' ilec-wardrobe__item-hint--on' : ''}`}>
            {selected ? 'Équipé' : hint}
          </span>
        </span>
        {selected && (
          <span className="ilec-wardrobe__check" aria-hidden="true">
            <Check size={14} strokeWidth={3} />
          </span>
        )}
      </button>
    );
  };

  return (
    <aside className="ilec-wardrobe" role="dialog" aria-label="Garde-robe">
      <div className="ilec-wardrobe__head">
        <span className="ilec-wardrobe__emblem" aria-hidden="true">
          <img src="/ile-c/icones/loge.svg" alt="" width={32} height={32} draggable={false} />
        </span>
        <div className="ilec-wardrobe__head-text">
          <h2 className="ilec-wardrobe__title">Garde-robe</h2>
          <div className="ilec-wardrobe__sub">{activeTab.actuel}</div>
        </div>
        <BoutonFermer onClick={onClose} ariaLabel="Fermer la garde-robe" />
      </div>

      {/* 3 onglets tactiles en une rangée (Tenue · Chapeau · Objet) */}
      <div className="ilec-wardrobe__tabs" role="tablist" aria-label="Catégories de garde-robe">
        {tabs.map(({ id, label, Icon }) => {
          const actif = categorie === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={actif}
              className={`ilec-wardrobe__tab${actif ? ' ilec-wardrobe__tab--active' : ''}`}
              onClick={() => {
                sound.click(0.98);
                setCategorie(id);
              }}
            >
              <Icon size={17} strokeWidth={2.4} aria-hidden="true" />
              <span className="ilec-wardrobe__tab-label">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Liste d'inventaire avec miniatures des vrais modèles 3D */}
      <div className="ilec-wardrobe__grid" role="tabpanel" aria-label={activeTab.label}>
        {categorie === 'tenue' &&
          TENUES_JOUEUR.map((item) =>
            renderCard(item.id, item.id, item.nom, item.indice, draft.tenue === item.id, () => {
              sound.click(1.02);
              onChange({ tenue: item.id as TenueJoueurId });
            }),
          )}

        {categorie === 'chapeau' &&
          CHAPEAUX_CATALOG.map((item) =>
            renderCard(
              item.id ?? 'none',
              item.id,
              item.nom,
              item.indice,
              (draft.chapeau ?? null) === item.id,
              () => {
                sound.click(item.id ? 1.02 : 0.98);
                onChange({ chapeau: item.id as ChapeauJoueurId | null });
              },
            ),
          )}

        {categorie === 'accessoire' &&
          OBJETS_CATALOG.map((item) =>
            renderCard(
              item.id ?? 'none',
              item.id,
              item.nom,
              item.indice,
              (draft.accessoire ?? null) === item.id,
              () => {
                sound.click(item.id ? 1.02 : 0.98);
                onChange({ accessoire: item.id as AccessoireJoueurId | null });
              },
            ),
          )}
      </div>

      {/* Action d'enregistrement au-dessus du safe space téléphone */}
      <div className="ilec-wardrobe__foot">
        <button
          type="button"
          className={`ilec-btn ilec-btn--s ilec-btn--block ilec-wardrobe__save${isDirty ? ' ilec-wardrobe__save--dirty' : ''}`}
          disabled={saving || !isDirty}
          onClick={onSave}
        >
          {saving ? 'Enregistrement…' : isDirty ? 'Enregistrer' : 'Tenue à jour'}
        </button>
      </div>
    </aside>
  );
}
