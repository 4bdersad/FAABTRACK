/* FAABTRACK : assistant passant par le serveur (fonction Supabase « faab-assistant »). La clé Claude reste sur le serveur, qui choisit
   seul le modèle, les consignes et les outils, vérifie le compte et applique les limites. Tant que la fonction n’est pas déployée,
   l’assistant propose seulement la clé personnelle : aucun bouton ne mène à un service absent. */
'use strict';
const AI_SERVER = window.AI_SERVER = {
  ok: false, left: null, asked: '',
  available: () => false,          /* sans compte, on ne peut pas savoir si la fonction existe : on ne la promet pas */
  ready: () => AI_SERVER.ok && !!me(),
  notice: () => t('Tes messages et les parties du journal consultées sont envoyés à Claude (Anthropic).', 'Your messages and the parts of the log it reads are sent to Claude (Anthropic).') + (AI_SERVER.left == null ? '' : ' ' + t(`Encore ${AI_SERVER.left} appels aujourd’hui (une question en utilise un ou plusieurs).`, `${AI_SERVER.left} calls left today (a question uses one or more).`)),
  async probe() {
    const u = me(); if (!u || AI_SERVER.asked === u.id || !navigator.onLine) return; AI_SERVER.asked = u.id;
    try { const r = await sb('/functions/v1/faab-assistant'); AI_SERVER.ok = !!(r && r.ready); AI_SERVER.left = r && r.left; } catch (e) { AI_SERVER.ok = false; if (isOffline(e)) AI_SERVER.asked = ''; }
    if (AI_SERVER.ok) coachPaint();
  },
  async call(messages) {
    try { const j = await sb('/functions/v1/faab-assistant', { method: 'POST', body: { messages } }); if (j && j.left != null) AI_SERVER.left = j.left; return j.message; }
    catch (e) {
      if (e.status === 429) throw Error(e.code === 'budget' ? t('L’assistant a atteint son budget du mois.', 'The assistant reached its monthly budget.') : e.code === 'minute' ? t('Trop de demandes à la suite : attends une minute.', 'Too many requests in a row: wait a minute.') : t('Limite du jour atteinte. L’assistant revient demain.', 'Daily limit reached. The assistant is back tomorrow.'));
      if (e.status === 401 || e.status === 403) throw Error(t('Reconnecte-toi dans Compte et partage.', 'Sign in again under Account & sharing.'));
      if (e.status === 413) throw Error(t('Conversation trop longue : commence une nouvelle conversation.', 'Conversation too long: start a new one.'));
      if (isOffline(e)) throw Error(t('Pas de réseau. Ton journal reste utilisable, l’assistant non.', 'No network. Your log still works, the assistant does not.'));
      throw Error(t('L’assistant n’a pas pu répondre. Réessaie.', 'The assistant could not answer. Try again.'));
    }
  }
};
const syncBeforeAssistant = cloudSync;
cloudSync = function () { return syncBeforeAssistant().then(() => AI_SERVER.probe()); };
