import React from 'react'
import DesktopHeader from '../../general_components/desktop/DesktopHeader'
import DesktopCoachingBookDemo from './DesktopCoachingBookDemo'
import DesktopSolutionCards from '../../general_components/desktop/DesktopSolutionCards'
import DesktopVideoSection from '../../general_components/desktop/DesktopVideoSection'
import DesktopExplainedCardShow from '../../general_components/desktop/DesktopExplainedCardShow'
import DesktopCoachingEducators from './DesktopCoachingEducators'

function DesktopCoachingLandingPageHome() {
    return (
        <div className="desktop_home_container">
            <DesktopHeader />
            <DesktopCoachingBookDemo />
            <DesktopSolutionCards />
            <DesktopCoachingEducators />
            <DesktopVideoSection />
            <DesktopExplainedCardShow />
        </div>
    )
}

export default DesktopCoachingLandingPageHome
