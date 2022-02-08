import React, { useState } from 'react'
import DesktopCoachingFormPopupButton from '../../coaching/desktop/DesktopCoachingFormPopupButton'
import Card from 'react-bootstrap/Card'
import VideoImg from '../../../assets/video_img.png'
import './DesktopVideoSection.css'

const path_name = window.location.pathname

function DesktopVideoSection() {

    return (
        <>
            <div className="expert_button_container row">
                <div className="col-6">
                    <a href="#getStarted" style={{ textDecoration: "none", display: path_name === '/coaching' ? 'none' : 'block' }}>
                        <div className="desktop_get_started_container">
                            <div className="desktop_get_started_text">Get Started</div>
                        </div>
                    </a>
                    <div className="desktop_get_started_container" style={{ display: path_name === '/coaching' ? 'block' : 'none' }}>
                        <DesktopCoachingFormPopupButton
                            button_style_css="desktop_get_started_text"
                            button_border_radius="0" />
                    </div>
                </div>
                <div className="col-5" >
                    <a href="https://api.whatsapp.com/send/?phone=+91-7307069083"><p className="desktop_talk_to_expert_text">Talk To Expert</p></a>
                </div>
            </div>
            {/* video section is hidden beacuse of delay in videos release */}
            <Card className="desktop_video_card_container">
                <p className="desktop_video_heading1" style={{ display: "none" }}>Gibbon Explained in a Few Minutes</p>
                <Card.Img src={VideoImg} alt='video' className="desktop_video_main" />
            </Card>
        </>
    )
}

export default DesktopVideoSection
