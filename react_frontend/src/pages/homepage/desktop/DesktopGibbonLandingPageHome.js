import React from 'react'
import DesktopHeader from '../../general_components/desktop/DesktopHeader'
import DesktopGibbonFormContainer from './DesktopGibbonFormContainer'
import './DesktopGibbonLandingPageHome.css'
import DesktopSolutionCards from '../../general_components/desktop/DesktopSolutionCards'
import DesktopExplainedCardShow from '../../general_components/desktop/DesktopExplainedCardShow'
import DesktopGibbonFaqsContainer from './DesktopGibbonFaqsContainer'
import DesktopFeaturedIn from '../../general_components/desktop/DesktopFeaturedIn'
import DesktopFooter from '../../general_components/desktop/DesktopFooter'
import DesktopTestimonial from '../../general_components/desktop/DesktopTestimonial'

function DesktopGibbonLandingPageHome() {
    return (
        <div className="desktop_home_container">
            <DesktopHeader />
            <DesktopGibbonFormContainer />
            <DesktopSolutionCards />
            <DesktopExplainedCardShow />
            <DesktopGibbonFaqsContainer />
            <DesktopTestimonial />
            <DesktopFeaturedIn />
            <DesktopFooter />
        </div>
    )
}

export default DesktopGibbonLandingPageHome
