/**
 * Sections switched off for the first free App Store release (1.0.3).
 *
 * Apple rejects "coming soon" placeholders (guideline 2.1), so an unfinished
 * section is hidden completely: no tab, card or menu row, and its routes are
 * closed to deep links. The code stays; set a flag to `true` to bring the
 * section back. docs/V1_0_3_YASHIRILGANLAR.md lists what each flag covers.
 */
export const FEATURES = {
  /**
   * "Xarita": the stage map behind the centre tab. It will hold AI tasks; until
   * they exist the map would be an empty placeholder, which Apple rejects.
   */
  studyMap: false,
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
   * Sensei AI: the /chat voice call, its AI terms page and the home and profile
   * entries. Hidden from the app for now (1.0.4); the server's AI is unchanged.
   */
  ai: false,
  /**
   * "Darslar": the centre tab with YouTube Shorts, videos and podcasts —
   * subtitles, tappable words, questions (docs/SHORTS_REJA.md). Takes the
   * centre slot from the stage map while studyMap is off.
   */
  darslar: true,
  /**
   * The locked "Video kurs" pill next to "Shorts" in Darslar. Apple may reject
   * a visible locked placeholder (2.1): switch this off for an App Store build.
   */
  videoCourseTeaser: true,
  /**
   * "Kanji": N5–N1 kanji with stroke-order writing practice, tests and games
   * (docs/KANJI_API.md). Entry points: the Home card and "Bugungi kanji"
   * widget, kanji in dictionary search and on word pages, the "Kanjilar" tab
   * in Lug‘atlarim and the Kanji source in O‘yinlar. Off: all of them hide and
   * metro.config.js leaves the src/app/kanji screens out of the bundle.
   */
  kanji: true,
} as const;
