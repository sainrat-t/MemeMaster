export interface TestFilmRecord {
  id: string;
  tmdb_id: number | null;
  wikidata_id: string | null;
  title: string;
  poster_url: string;
  release_date: string;
  release_year: number;
  certification_fr: 'TP' | '-12' | '-16' | '-18' | null;
  genres: string[];
  runtime_minutes: number;
  director: string;
  cast: string[];
  original_language: string;
  origin_country: string[];
  youtube_trailer_id: string | null;
  source: string;
}

declare const testFilms: TestFilmRecord[];
export default testFilms;
