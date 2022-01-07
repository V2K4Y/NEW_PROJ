import React from 'react'
import DesktopHeader from './DesktopHeader'
import DesktopDetailsform from './DesktopDetailsForm'
import './DesktopLandingPageHome.css'
import DesktopSolutionCards from './DesktopSolutionCards'
import DesktopGibbonExplainedCardShow from './DesktopGibbonExplainedCardShow'
import DesktopFaqsContainer from './DesktopFaqsContainer'
import DesktopAsSeenOn from './DesktopAsSeenOn'
import DesktopFooter from './DesktopFooter'
import DesktopTestimonial from './DesktopTestimonial'

function DesktopLandingPageHome() {
    return (
        <div className="desktop_home_container">
            <DesktopHeader />
            <DesktopDetailsform />
            <DesktopSolutionCards />
            <DesktopGibbonExplainedCardShow />
            <DesktopFaqsContainer />
            <DesktopTestimonial />
            <DesktopAsSeenOn />
            <DesktopFooter />
        </div>
    )
}
export default DesktopLandingPageHome
