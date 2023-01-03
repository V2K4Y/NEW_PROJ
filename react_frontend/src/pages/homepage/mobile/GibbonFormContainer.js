import './GibbonFormContainer.css'
import MobileFormV2 from '../../general_components/mobile/mobile_form/MobileFormV2'
import React from 'react'
import TrustedByV2 from '../../general_components/mobile/TrustedByV2'
import GibbonLine from './GibbonLine'

function GibbonFormContainer() {

    return (
        // id="get_started" is used here so that user can be directly directed to this section when #get_started appended to the url.
        <div id="get_started" className='row'>
            <div className="col-12">
                <div className='form_v2_heading_container'>
                    <div className="form_v2_heading"><span style={{ color: "000000" }}>Let’s Get</span> <span style={{ color: "#F0512C" }}> Online Ready </span></div>
                    <div className="form_v2_heading"><span style={{ color: "000000", paddingBottom: '7%' }}>in Just</span> <span style={{ color: "#F0512C" }}>30 Minutes</span>
                    </div>
                    <div style={{ marginTop: '2%' }}>
                        <GibbonLine />
                    </div>
                </div>
                <TrustedByV2 />
                <MobileFormV2 />
            </div>
        </div>
    )

}

export default GibbonFormContainer