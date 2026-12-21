import { SlideElement } from '@/components/slide-element';
import type { SlideEdit, Visibility } from '@/components/slide-element';
import { Markdown } from '@/lib/markdown';
import { buildSteps, imageUrl } from '@/lib/slides';
import type { CanvasContent, LayoutContent, Slide } from '@/types';

function LayoutSlide({ content }: { content: LayoutContent }) {
    const lines = content.body.split('\n').filter((line) => line.trim());

    switch (content.layout) {
        case 'title':
        case 'section':
            return (
                <div className={`slide-${content.layout}`}>
                    <h1>{content.heading}</h1>
                    {content.body && <p>{content.body}</p>}
                </div>
            );
        case 'bullets':
            return (
                <div className="slide-prose">
                    <h1>{content.heading}</h1>
                    <ul>
                        {lines.map((line, index) => (
                            <li key={index}>{line.replace(/^[-*]\s+/, '')}</li>
                        ))}
                    </ul>
                </div>
            );
        case 'image-text':
            return (
                <div className="slide-split">
                    <div className="slide-prose">
                        <h1>{content.heading}</h1>
                        {content.body && <p>{content.body}</p>}
                    </div>
                    {content.image ? (
                        <img src={imageUrl(content.image)} alt="" />
                    ) : (
                        <div className="slide-image-gap" />
                    )}
                </div>
            );
        case 'quote':
            return (
                <figure className="slide-quote">
                    <blockquote>{content.heading}</blockquote>
                    {content.body && <figcaption>{content.body}</figcaption>}
                </figure>
            );
    }
}

type Props = {
    slide: Slide;
    edit?: SlideEdit;
    /** Set while presenting: makes links and videos work. */
    presentationId?: number;
    /** How many animated items are visible. Leave out to show everything. */
    step?: number;
};

function CanvasSlide({
    slide,
    content,
    edit,
    presentationId,
    step,
}: Props & { content: CanvasContent }) {
    const steps = step === undefined ? [] : buildSteps(slide);
    const stepOf = (id: string, line: number | null) =>
        steps.findIndex((item) => item.id === id && item.line === line);
    const visibility: Visibility | undefined =
        step === undefined
            ? undefined
            : {
                  isVisible: (id, line) => stepOf(id, line) < step,
                  isNew: (id, line) =>
                      step > 0 && stepOf(id, line) === step - 1,
              };

    return (
        <div className="relative h-full overflow-x-clip">
            {content.elements.map((element) => (
                <SlideElement
                    key={element.id}
                    element={element}
                    edit={edit}
                    presentationId={presentationId}
                    visibility={visibility}
                />
            ))}
        </div>
    );
}

export function SlideContent(props: Props) {
    const { slide } = props;

    switch (slide.kind) {
        case 'layout':
            return <LayoutSlide content={slide.content} />;
        case 'markdown':
            return (
                <div className="slide-prose">
                    <Markdown source={slide.content.markdown} />
                </div>
            );
        case 'canvas':
            return <CanvasSlide {...props} content={slide.content} />;
        case 'image':
            return (
                <img
                    className={
                        slide.content.fit === 'width'
                            ? 'block w-full'
                            : 'block size-full object-contain'
                    }
                    src={imageUrl(slide.content.path)}
                    alt=""
                />
            );
    }
}
