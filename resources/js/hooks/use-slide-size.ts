import { createContext, useContext } from 'react';
import { slideSize } from '@/lib/slides';
import type { SlideSize } from '@/lib/slides';

/** The size at which slides are laid out, set once for a whole page. */
export const SlideSizeContext = createContext<SlideSize>(slideSize());

export function useSlideSize(): SlideSize {
    return useContext(SlideSizeContext);
}
