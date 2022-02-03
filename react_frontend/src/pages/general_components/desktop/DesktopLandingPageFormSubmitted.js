import React from 'react'
import './DesktopLandingPageFormSubmitted.css'
import Button from 'react-bootstrap/Button';
import DesktopHeader from './DesktopHeader';
import Girl from '../../../assets/girl.png'

function DesktopLandingPageFormSubmitted() {
    return (
        <div>
            <DesktopHeader />
            <div className='desktop_form_submitted_template'>
                <div className="container-fluid">
                    <div className="row">
                        <div className="col-md-8 col-xl-8" >
                            <div className="submitted_form_heading_container">
                                <p className='desktop_head1'> Thank you. You're All Set!</p>
                                <p className="desktop_head2">Our Expert will get in touch with you shortly.</p>
                            </div>
                            <div className="submitted_form_button_container">
                                <p className="desktop_head3">Meanwhile, you can have a look at the Demo Portal</p>
                                <a href="https://demo-site-2e8ab2.edugorilla.com/">
                                    <Button className='desktop_demo_button' variant="danger"><p className='desktop_button_content2'>View Demo Portal</p></Button>
                                </a>
                            </div>
                        </div>
                        <div className="col-md-4 col-xl-4">
                            <div><img src={Girl} alt='girl' className='desktop_girl' /></div>
                        </div>
                    </div>
                </div>
            </div>
        </div >
    )
}

export default DesktopLandingPageFormSubmitted

