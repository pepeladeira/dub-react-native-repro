import dub from '@dub/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import analytics from '@react-native-firebase/analytics';

type LogFn = (type: string, data?: Record<string, any>) => void;

const DUB_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_DUB_PUBLISHABLE_KEY ?? '';
const DUB_DOMAIN = process.env.EXPO_PUBLIC_DUB_DOMAIN ?? '';

export function initDub(log: LogFn) {
  log('dub_init', {
    publishableKey: DUB_PUBLISHABLE_KEY ? `${DUB_PUBLISHABLE_KEY.slice(0, 8)}...` : '(empty)',
    domain: DUB_DOMAIN || '(empty)',
  });

  if (!DUB_PUBLISHABLE_KEY || !DUB_DOMAIN) {
    log('dub_init_warning', {
      message: 'Missing EXPO_PUBLIC_DUB_PUBLISHABLE_KEY or EXPO_PUBLIC_DUB_DOMAIN in .env',
    });
    return;
  }

  dub.init({
    publishableKey: DUB_PUBLISHABLE_KEY,
    domain: DUB_DOMAIN,
  });

  log('dub_init_complete', {});
}

export async function trackOpen(deepLink: string | undefined, log: LogFn) {
  log('track_open_start', { deepLink: deepLink ?? '(none — deferred)' });
  const start = Date.now();

  try {
    const result = await dub.trackOpen(deepLink);
    const elapsed = Date.now() - start;

    log('track_open_success', {
      clickId: result?.clickId,
      linkId: result?.link?.id,
      linkDomain: result?.link?.domain,
      linkKey: result?.link?.key,
      linkUrl: result?.link?.url,
      elapsed: `${elapsed}ms`,
    });

    return result;
  } catch (error: any) {
    const elapsed = Date.now() - start;
    log('track_open_error', {
      error: error?.message ?? JSON.stringify(error),
      elapsed: `${elapsed}ms`,
    });
    throw error;
  }
}

export async function trackLead(
  params: {
    eventName: string;
    customerExternalId: string;
    customerName?: string;
    customerEmail?: string;
  },
  log: LogFn
) {
  log('track_lead_start', params);
  const start = Date.now();

  try {
    const result = await dub.trackLead(params);
    const elapsed = Date.now() - start;
    log('track_lead_success', { result, elapsed: `${elapsed}ms` });
    return result;
  } catch (error: any) {
    const elapsed = Date.now() - start;
    log('track_lead_error', {
      error: error?.message ?? JSON.stringify(error),
      elapsed: `${elapsed}ms`,
    });
    throw error;
  }
}

export async function trackSale(
  params: {
    customerExternalId: string;
    amount: number;
    currency?: string;
    eventName?: string;
  },
  log: LogFn
) {
  log('track_sale_start', params);
  const start = Date.now();

  try {
    const result = await dub.trackSale(params);
    const elapsed = Date.now() - start;
    log('track_sale_success', { result, elapsed: `${elapsed}ms` });
    return result;
  } catch (error: any) {
    const elapsed = Date.now() - start;
    log('track_sale_error', {
      error: error?.message ?? JSON.stringify(error),
      elapsed: `${elapsed}ms`,
    });
    throw error;
  }
}

export async function getStoredClickId(log: LogFn): Promise<string | null> {
  let clickId = await AsyncStorage.getItem('dub_click_id');
  if (!clickId) {
    clickId = await AsyncStorage.getItem('dub:click_id');
  }
  log('get_click_id', {
    clickId: clickId ?? '(none)',
    source: clickId
      ? (await AsyncStorage.getItem('dub_click_id'))
        ? 'dub_click_id'
        : 'dub:click_id'
      : 'n/a',
  });
  return clickId;
}

export function parseUtmsFromUrl(url: string): Record<string, string> | null {
  try {
    const params = new URL(url).searchParams;
    const source = params.get('utm_source');
    const medium = params.get('utm_medium');
    const campaign = params.get('utm_campaign');

    if (!source && !medium && !campaign) return null;

    const utms: Record<string, string> = {};
    if (source) utms.source = source;
    if (medium) utms.medium = medium;
    if (campaign) utms.campaign = campaign;
    const term = params.get('utm_term');
    const content = params.get('utm_content');
    if (term) utms.term = term;
    if (content) utms.content = content;
    return utms;
  } catch {
    return null;
  }
}

export async function sendUtmsToFirebase(
  linkUrl: string,
  log: LogFn
) {
  const utms = parseUtmsFromUrl(linkUrl);

  if (!utms) {
    log('firebase_utm_skip', { reason: 'No UTM parameters in resolved URL', linkUrl });
    return;
  }

  log('firebase_utm_start', utms);

  try {
    await analytics().logCampaignDetails({
      source: utms.source ?? '',
      medium: utms.medium ?? '',
      campaign: utms.campaign ?? '',
      term: utms.term,
      content: utms.content,
    });
    log('firebase_utm_success', utms);
  } catch (error: any) {
    log('firebase_utm_error', { error: error?.message ?? JSON.stringify(error) });
  }
}

export async function resetFirstLaunch(log: LogFn) {
  await AsyncStorage.removeItem('dub_has_launched');
  await AsyncStorage.removeItem('is_first_launch');
  await AsyncStorage.removeItem('dub_click_id');
  await AsyncStorage.removeItem('dub:click_id');
  log('reset_first_launch', { message: 'All Dub state cleared from AsyncStorage' });
}
