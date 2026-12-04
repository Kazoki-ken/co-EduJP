/**
 * Sections switched off for the first free App Store release (1.0.3).
 *
 * Apple rejects "coming soon" placeholders (guideline 2.1), so an unfinished
 * section is hidden completely: no tab, card or menu row, and its routes are
 * closed to deep links. The code stays; set a flag to `true` to bring the
 * section back. docs/V1_0_3_YASHIRILGANLAR.md lists what each flag covers.
 */
export const FEATURES = {
  /** "Darslar": the N5 video course map (▶ tab), lessons, tariff page and lesson reminders. */
  videoLessons: false,
  /**
   * Premium: the /premium screen, store purchases, upgrade prompts and badges.
   * The features it used to unlock are free while the server's "Tekin davr"
   * (`free_launch`) switch is on; limits then show without an upgrade offer.
   */
  premium: false,
  /**
   * Sensei's optional "18+ hazil" mode: the switch, its consent sheet and the
   * revoke link. It stays available on the web site (server `adultMode`);
   * the app never starts an adult session while this is off.
   */
  adultAi: false,
  /** "Kosmik otishma": still in testing (admins only on the server), so not listed at all. */
  kosmik: false,
  /**
   * The "Yana imkoniyatlar" cards on the Suhbat tab (Rolli o'yin, Kunlik mavzu,
   * Talaffuz murabbiyi) and their /coming-soon screen. They are announcements
   * of features that do not exist yet, which Apple treats as placeholders.
   */
  comingSoon: false,
} as const;
