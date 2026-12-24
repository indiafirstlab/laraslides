import { Button } from '@/components/button';
import { FileUpload } from '@/components/editor/file-upload';
import { imageUrl, splitMarkdown } from '@/lib/slides';
import { store } from '@/routes/presentations/images';
import type { UploadedImage } from '@/types';

type Props = {
    presentationId: number;
    markdown: string;
    onChange: (markdown: string) => void;
    onSplit: (parts: string[]) => void;
};

export function MarkdownPanel({
    presentationId,
    markdown,
    onChange,
    onSplit,
}: Props) {
    const parts = splitMarkdown(markdown);

    return (
        <>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
                Markdown
                <textarea
                    className="field font-mono leading-relaxed font-normal"
                    rows={16}
                    spellCheck
                    placeholder={
                        '# Heading\n\n- First point\n- **Second** point\n\n---\n\n# Next slide'
                    }
                    value={markdown}
                    onChange={(event) => onChange(event.target.value)}
                />
            </label>
            {parts.length > 1 ? (
                <Button onClick={() => onSplit(parts)}>
                    Split into {parts.length} slides
                </Button>
            ) : (
                <p className="text-sm text-pretty text-muted">
                    Put --- on its own line to divide a long text into several
                    slides.
                </p>
            )}
            <p className="text-sm text-pretty text-muted">
                Add pictures, icons and tables from the Insert bar, or type
                them: <code className="font-mono">:Rocket:</code> shows an icon,
                and lines like{' '}
                <code className="font-mono">| Name | Price |</code> make a
                table.
            </p>
            <FileUpload<UploadedImage>
                field="image"
                url={store.url(presentationId)}
                accept="image/jpeg,image/png,image/gif,image/webp"
                label="Add picture"
                error="The picture was not uploaded. Use a JPG, PNG, GIF or WebP smaller than 20 MB."
                onUploaded={({ path }) =>
                    onChange(
                        `${markdown.trimEnd()}\n\n![](${imageUrl(path)})\n`.trimStart(),
                    )
                }
            />
        </>
    );
}
