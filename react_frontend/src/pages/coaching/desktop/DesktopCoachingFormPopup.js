import React from 'react'
import DesktopCoachingForm from './DesktopCoachingForm'
import Logo from '../../../assets/logo.png'
import './DesktopCoachingFormPopup.css'

function DesktopCoachingFormPopup() {
    return (
        <>
            <div className="modal_form_container">
                <img
                    src={Logo}
                    width="13%"
                    height="auto"
                    className="d-inline-block align-top modal_logo"
                    alt="gibbon logo"
                />
                <DesktopCoachingForm />
            </div>
        </>
    )
}

export default DesktopCoachingFormPopup
