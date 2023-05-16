import { Component } from 'react';
import DesktopGibbonBookDemo from '../../homepage/desktop/desktop_book_demo/DesktopGibbonBookDemo';
import DesktopTestimonialV2 from '../../homepage/desktop/desktop_testimonial_v2/DesktopTestimonialV2';

class PPCTestimonialFormConatainer extends Component {

    render() {
        return (
            <div id='get_started' className="row pt-2">
                <div className="col-6" style={{ padding: '2vw', backgroundColor:'#F7F8FF' }}>
                    <DesktopTestimonialV2 />
                </div>
                <div className='col-6'>
                    <DesktopGibbonBookDemo />
                </div>
            </div>
        )
    }
}

export default PPCTestimonialFormConatainer