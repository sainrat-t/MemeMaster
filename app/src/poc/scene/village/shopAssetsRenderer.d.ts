export type ShopFurnitureCode = 'chair' | 'popcorn' | 'hat' | 'projector';

export function getBoosterPack3DUrl(variant?: 'free' | 'bobines'): string | null;
export function getShopFurniture3DUrl(code: ShopFurnitureCode): string | null;
