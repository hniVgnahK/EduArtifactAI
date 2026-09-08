import { Link } from 'react-router-dom';
import ArtifactGenerationForm from '../../components/artifact/ArtifactGenerationForm';

/**
 * Provides the dedicated route for creating a minigame.
 * The generation form is shared with the homepage to keep behavior consistent.
 */
export default function CreateArtifactPage() {
  return (
    <div className="min-h-screen bg-surface font-jakarta">
      <header className="border-b border-surface-container bg-surface-container-lowest">
        <div className="mx-auto flex max-w-4xl items-center gap-unit-md px-unit-lg py-unit-md">
          <Link
            to="/artifacts"
            className="font-rubik text-label-md text-primary transition hover:text-on-primary-fixed-variant"
          >
            Quay lại bài giảng
          </Link>
          <h1 className="font-rubik text-headline-sm text-on-surface">Tạo minigame mới</h1>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-unit-lg py-unit-xl">
        <p className="mb-unit-lg max-w-2xl font-jakarta text-body-md text-on-surface-variant">
          Tải tệp bài giảng để tạo Speed Quiz, Matching Pair hoặc Crossword.
        </p>
        <div className="rounded-3xl bg-surface-container-lowest p-unit-lg shadow-lg sm:p-unit-xl">
          <ArtifactGenerationForm cancelHref="/artifacts" />
        </div>
      </main>
    </div>
  );
}
