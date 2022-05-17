import './GibbonFormContainer.css'
import MobileFormV2 from '../../general_components/mobile/mobile_form/MobileFormV2'
import React from 'react'

function GibbonFormContainer() {

    return (
        <div className='row'>
            <div className="col-12">
                <div className='form_v2_heading_container'>
                    <div className="form_v2_heading"><span style={{ color: "000000" }}>Let’s Get</span> <span style={{ color: "#F0512C" }}> Online Ready </span></div>
                    <div className="form_v2_heading"><span style={{ color: "000000" }}>in just</span> <span style={{ color: "#F0512C" }}>30 Minutes</span></div>
                </div>
                <MobileFormV2 />
            </div>
        </div>
    )

}

export default GibbonFormContainer

