import { CareerPaths } from './sections/CareerPaths'
import { Community } from './sections/Community'
import { Discover } from './sections/Discover'
import { FinalCta } from './sections/FinalCta'
import { Hero } from './sections/Hero'
import { HowItWorks } from './sections/HowItWorks'
import { LearnFeatures } from './sections/LearnFeatures'
import { Pillars } from './sections/Pillars'
import { Resources } from './sections/Resources'

export function LandingPage() {
  return (
    <>
      <Hero />
      <Pillars />
      <Discover />
      <CareerPaths />
      <HowItWorks />
      <LearnFeatures />
      <Resources />
      <Community />
      <FinalCta />
    </>
  )
}
