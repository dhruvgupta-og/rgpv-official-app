import { InstrumentSans_400Regular } from "@expo-google-fonts/instrument-sans/400Regular";
import { InstrumentSans_500Medium } from "@expo-google-fonts/instrument-sans/500Medium";
import { InstrumentSans_600SemiBold } from "@expo-google-fonts/instrument-sans/600SemiBold";
import { Michroma_400Regular } from "@expo-google-fonts/michroma/400Regular";
import { InstrumentSans_700Bold } from "@expo-google-fonts/instrument-sans/700Bold";

/**
 * Fonts for the website. Screens shared with the phone app ask for the "Inter_*" names,
 * so on the website those names load Instrument Sans and every page matches. Headings use Michroma.
 */
export const appFonts = {
  Inter_400Regular: InstrumentSans_400Regular,
  Inter_500Medium: InstrumentSans_500Medium,
  Inter_600SemiBold: InstrumentSans_600SemiBold,
  Inter_700Bold: InstrumentSans_700Bold,
  Michroma_400Regular,
};
