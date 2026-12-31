import { Navbar } from '../common/Navbar'
import { HomeContainer } from '../features/home/HomeContainer'

export function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-bg text-text lg:h-dvh lg:overflow-hidden">
      <Navbar />
      <HomeContainer />
    </div>
  )
}
