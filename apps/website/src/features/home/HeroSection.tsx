import { useRef } from 'react'
import { Button } from '../../common/Button'
import { GesturePreview } from './GesturePreview'

export function HeroSection() {
  const previewRef = useRef<HTMLDivElement>(null)

  const handleTryPreview = () => {
    previewRef.current?.focus()
  }

  return (
    <section className="mx-auto w-full max-w-6xl overflow-x-hidden px-6 py-8 lg:px-8 lg:py-8">
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="flex flex-col items-start gap-6">
          <h1 className="text-4xl font-bold tracking-tight text-text sm:text-5xl">
            Scroll without touch.
          </h1>
          <p className="max-w-lg text-base leading-relaxed text-muted sm:text-lg">
            Move your hand up or down in front of the camera to move through
            reels and pages.
          </p>
          <Button variant="primary" onClick={handleTryPreview}>
            Try the preview
          </Button>
        </div>

        <div className="flex justify-center lg:justify-end">
          <GesturePreview ref={previewRef} />
        </div>
      </div>
    </section>
  )
}
