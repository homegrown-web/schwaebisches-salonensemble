/**
 * Site settings of the enquiry endpoint (#54): labels of the mail to the
 * ensemble and the static result pages for requests without JavaScript.
 * The pages are `src/pages/anfrage/danke.astro` and `fehler.astro` (#55).
 */
import type { EnquiryMailText } from "../src/enquiry/handler";

/** Labels of the internal mail to the ensemble (German; UI microcopy, needs approval). */
export const enquiryMailText = {
  subject: { full: "Anfrage", short: "Kurzanfrage" },
  fields: {
    occasion: "Anlass",
    occasionOther: "Welcher Anlass",
    date: "Datum",
    place: "Ort",
    guests: "Gäste",
    budget: "Budgetrahmen",
    lineUp: "Besetzung",
    musicStyle: "Musikstil",
    name: "Name",
    contact: "E-Mail oder Telefon",
    message: "Nachricht",
  },
} as const satisfies EnquiryMailText;

/** Result pages per locale; every locale currently uses the German pages. */
export function enquiryPages(_locale: string): { success: string; error: string } {
  return { success: "/anfrage/danke/", error: "/anfrage/fehler/" };
}
