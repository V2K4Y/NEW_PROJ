import React from 'react'
import Card from 'react-bootstrap/Card'
import VideoImg from '../../../assets/video_img.png'


function VedioSection() {
    return (
        <div>
            <div className="expert_started_container">
                <a href="https://api.whatsapp.com/send/?phone=+91-7307069083" style={{ textDecoration: "none" }}>
                    <div className="talk_to_expert_container">
                        <div className="talk_to_expert_text">Talk To Expert</div>
                    </div>
                </a>
                <a href="#get_started"><div className="get_started_text" >Get Started</div></a>
            </div>
            <p className="heading1" style={{ fontSize: "5.2vw", display: "none" }} >Gibbon Explained in a Few Minutes</p>
            <Card.Img src={VideoImg} alt='video_img' className="card_img_main" style={{ display: "none" }} />
        </div>
    )
}

export default VedioSection
