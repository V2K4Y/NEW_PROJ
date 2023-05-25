import { Component } from 'react'
import { Helmet } from "react-helmet"
import DesktopHeader from '../../general_components/desktop/DesktopHeader'
import DesktopFringeBenifits from '../../homepage/desktop/desktop_fringe_benifits/DesktopFringeBenifits'
import DesktopCoachingEducators from '../../coaching/desktop/DesktopCoachingEducators'
import GibbonFAQ from '../../homepage/mobile/faq/GibbonFAQ'
import PPCTestimonialFormConatainer from './PPCTestimonialFormConatainer'
import DesktopFooter from '../../general_components/desktop/DesktopFooter'
import DesktopTrustedByV2 from '../../general_components/desktop/DesktopTrustedByV2'
import PPCSolutions from './ppc_solutions/PPCSolutions'
import GetStartedText from '../../general_components/mobile/get_started_text/GetStartedText'
import GetStartedContainer from '../../general_components/mobile/get_started_container/GetStartedContainer'

class DesktopPPCLandingPage extends Component {

    render() {
        return (
            <>
                <Helmet>
                    <title>Make your Brand Online-Ready with Gibbon by EduGorilla</title>
                    <meta name="description" content="noindex" />
                </Helmet>
                <div className="container-fluid home_container">
                    <DesktopHeader />
                    <PPCTestimonialFormConatainer />
                    <DesktopTrustedByV2 />
                    <PPCSolutions />
                    <DesktopFringeBenifits />
                    <DesktopCoachingEducators />
                    <div className='pt-5 pb-5'>
                        <GetStartedText />
                    </div>
                    <GibbonFAQ />
                    <GetStartedContainer />
                    <DesktopFooter />
                </div>
            </>
        )
    }
}

export default DesktopPPCLandingPage