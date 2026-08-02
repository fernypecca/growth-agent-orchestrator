export const CATEGORIES = [
  { id: 'photographer', label: 'Photographer', emoji: '📸', suggestedTicket: 2800 },
  { id: 'music', label: 'Music / DJ', emoji: '🎧', suggestedTicket: 1500 },
  { id: 'catering', label: 'Catering', emoji: '🍽️', suggestedTicket: 5500 },
  { id: 'venue', label: 'Venue', emoji: '🏰', suggestedTicket: 12000 },
  { id: 'planner', label: 'Wedding Planner', emoji: '📋', suggestedTicket: 3500 },
  { id: 'video', label: 'Video', emoji: '🎥', suggestedTicket: 2200 },
  { id: 'florist', label: 'Florist', emoji: '💐', suggestedTicket: 1200 },
]

export const MARKETS = [
  { code: 'UK', label: 'United Kingdom', symbol: '£', locale: 'en-GB' },
  { code: 'ES', label: 'Spain', symbol: '€', locale: 'es-ES' },
  { code: 'IT', label: 'Italy', symbol: '€', locale: 'it-IT' },
  { code: 'FR', label: 'France', symbol: '€', locale: 'fr-FR' },
  { code: 'BR', label: 'Brazil', symbol: 'R$', locale: 'pt-BR' },
  { code: 'MX', label: 'Mexico', symbol: '$', locale: 'es-MX' },
  { code: 'PT', label: 'Portugal', symbol: '€', locale: 'pt-PT' },
  { code: 'IN', label: 'India', symbol: '₹', locale: 'en-IN' },
]

export function getCategory(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0]
}

export function getMarket(code) {
  return MARKETS.find((m) => m.code === code) || MARKETS[0]
}
