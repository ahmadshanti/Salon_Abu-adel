import * as WebBrowser from 'expo-web-browser';
import { productPageUrl } from './format';
import { colors } from './theme';

/**
 * «اطلب»: ordering stays on the website for now, so the product's page on adlisalon.com opens in the in-app browser
 * (SFSafariViewController on iOS), on the chosen variant when there is one.
 */
export function openProductPage(slug: string, sku?: string | null) {
  return WebBrowser.openBrowserAsync(productPageUrl(slug, sku), {
    controlsColor: colors.accentInk,
    toolbarColor: colors.ground,
    dismissButtonStyle: 'close',
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
  }).catch(() => {});
}
