import './DesktopTestimonialV2.css'
import { Component, createRef } from 'react'
import $ from 'jquery'
import DesktopLine from '../DesktopLine'
import Carousel from 'react-bootstrap/Carousel'
import DesktopTestimonialDescription from './DesktopTestimonialDescription';
import DesktopReviewContainer from '../../../general_components/common/review_container/ReviewContainer'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const path_name = window.location.pathname;

const images2 = importAll(require.context('./assets', false, /\.(png|jpe?g|svg)$/));

class DesktopTestimonialV2 extends Component {

    constructor(props) {
        super(props)
        this.desktop_testimonial_content = [
            {
                image: images2[props.image_1].default,
                content: props.content_1,
            },
            {
                image: images2[props.image_2].default,
                content: props.content_2,
            },
            {
                image: images2[props.image_3].default,
                content: props.content_3,
            },
            {
                image: images2[props.image_4].default,
                content: props.content_4,
            },
            {
                image: images2[props.image_5].default,
                content: props.content_5,
            },
            {
                image: images2[props.image_6].default,
                content: props.content_6,
            },
            {
                image: images2[props.image_7].default,
                content: props.content_7,
            },
            {
                image: images2[props.image_8].default,
                content: props.content_8,
            },
            {
                image: images2[props.image_9].default,
                content: props.content_9,
            },
            {
                image: images2[props.image_10].default,
                content: props.content_10,
            },
            {
                image: images2[props.image_11].default,
                content: props.content_11,
            },
            {
                image: images2[props.image_12].default,
                content: props.content_12,
            }
        ]

        this.state = {
            show_left_arrow: false,
            show_right_arrow: true
        }
        this.position_counter = 0;
        this.testimonial_scroll_step = null;
        this.ref_testinomial_child = this.desktop_testimonial_content.map(() => { return createRef(); });
        this.ref_testinomial_parent = createRef();
    }

    preSlideAction() {
        if (this.position_counter >= 0) {
            this.position_counter -= 1;
        }
        $(this.ref_testinomial_parent.current).animate({
            scrollLeft: this.position_counter * this.testimonial_scroll_step
        }, 500, () => {
            let x_quard_diff_first_child = this.ref_testinomial_parent.current.getBoundingClientRect().left - this.ref_testinomial_child[0].current.getBoundingClientRect().left
            if (x_quard_diff_first_child < 4) {
                this.setState({
                    show_left_arrow: false
                })
            }
            this.setState({
                show_right_arrow: true
            })
        });
    }

    nextSlideAction() {
        if (this.position_counter < this.desktop_testimonial_content.length) {
            this.position_counter += 1;
        }
        $(this.ref_testinomial_parent.current).animate({
            scrollLeft: this.position_counter * this.testimonial_scroll_step
        }, 500, () => {
            let x_quard_diff_last_child = this.ref_testinomial_child[this.desktop_testimonial_content.length - 1].current.getBoundingClientRect().right - this.ref_testinomial_parent.current.getBoundingClientRect().right
            if (x_quard_diff_last_child < 4) {
                this.setState({
                    show_right_arrow: false
                })
            }
            this.setState({
                show_left_arrow: true
            })
        });
    }

    componentDidMount() {
        if (path_name !== '/ppc') {
            this.testimonial_scroll_step = this.ref_testinomial_child[2].current.getBoundingClientRect().left - this.ref_testinomial_parent.current.getBoundingClientRect().left;
        }
    }

    render() {
        return (
            // id="customers" is used here so that user can be directly directed to this section when #customers appended to the url.
            <div id="customers" className="row desktop_testimonial_container">
                <div className="col-12" style={{ marginLeft: '2%' }}>
                    <div className="desktop_testimonial_heading_v2" style={path_name === '/ppc' ? { fontSize:'2vw', paddingTop: '11%' } : {}}>
                        <span style={{ color: "#000000" }}>What Our</span><span style={{ color: "#F0512C" }}> Customers Say</span>
                        <div style={{ marginTop: '.5%' }}>
                            <DesktopLine />
                        </div>
                    </div>
                    { path_name !== '/ppc' ? <DesktopTestimonialDescription /> : ''}
                    {
                        path_name !== '/ppc' ?
                            <div className="row testimonial_v2_bottom_row">
                                <div className="col-1">
                                    {this.state.show_left_arrow === false ? ''
                                        :
                                        <button onClick={() => this.preSlideAction()} className="testimonial_left_slider_arrow_v2">
                                            <img src={images2['left_arrow_testimonial_v2.png'].default} loading="lazy" alt='left_arrow' />
                                        </button>
                                    }
                                </div>
                                <div className="col-10" style={{ paddingLeft: '20px' }}>
                                    <div className="scrollmenu desktop_testimonial_scroller d-flex" ref={this.ref_testinomial_parent}>
                                        {this.desktop_testimonial_content.map((desktop_testimonial, index) => {
                                            return (
                                                <div className='col-6' key={index} ref={this.ref_testinomial_child[index]}>
                                                    <div className="row gutter_css_update">
                                                        <div className="col-7">
                                                            <img className='testimonial-img' src={desktop_testimonial.image} alt='client_logo' style={{ width: '20vw' }} />
                                                        </div>
                                                        <div className="col-5 desktop_testimonial_text_v2">
                                                            {desktop_testimonial.content}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                                <div className="col-1">
                                    {this.state.show_right_arrow === false ? ''
                                        :
                                        <button onClick={() => this.nextSlideAction()} className="testimonial_right_slider_arrow_v2">
                                            <img src={images2['right_arrow_testimonial_v2.png'].default} loadings="lazy" alt='right_arrow' />
                                        </button>
                                    }
                                </div>
                            </div>
                            :
                            <div className="row pt-3">
                                {/*.gx-* classes can be used to control the horizontal gutter widths. The .container or .container-fluid parent may need to be adjusted if larger gutters are used too to avoid unwanted overflow.*/}
                                <div className='col-12 gx-0 pl-5 pr-5'>
                                    <Carousel indicators={false} interval={3000} pause={false}>
                                        {this.desktop_testimonial_content.map((desktop_testimonial, index) => {
                                            return (
                                                <Carousel.Item key={index}>
                                                    <div className='row'>
                                                        <div className='col-6 d-flex justify-content-end'>
                                                            <img className="ppc_testimonial-img" src={desktop_testimonial.image} alt="testimonial_img" />
                                                        </div>
                                                        <div className='col-6 d-block mt-auto mb-auto ppc_desktop_testimonial_text_v2'>
                                                            <p className=''>{desktop_testimonial.content}</p>
                                                        </div>
                                                    </div>
                                                </Carousel.Item>
                                            );
                                        })}
                                    </Carousel>
                                    <DesktopReviewContainer />
                                </div>
                            </div>
                    }
                    { path_name === '/ppc' ? <DesktopTestimonialDescription /> : '' }
                </div>
            </div>
        )
    }
}

DesktopTestimonialV2.defaultProps = {
    image_1: "desktop_testimonials_v2_1.png",
    content_1: "We’ve now transitioned from offline to digital teaching by using Gibbon, a White Label solution from EduGorilla. Gibbon offers multiple features like seamless live classes & video recording which helped us scale up our education system.",
    image_2: "desktop_testimonials_v2_2.png",
    content_2: "I am very happy with Gibbon. For months, I have been looking for ways to start my educational brand but wasn’t able to start but with Gibbon’s Plug & Play solution, we launched our brand in a few hours. I was able to create video courses, conduct LIVE classes and much more with Gibbon on the go.",
    image_3: "desktop_testimonials_v2_3.png",
    content_3: "I've transformed my offline teaching fully into digital mode using Gibbon’s Plug & Play Solution. For me, it’s an amazing platform that caters all needs from top notch content to technical support. It has increased my earnings tremendously.",
    image_4: "desktop_testimonials_v2_4.png",
    content_4: "I heard about Gibbon from my family relative, he was scaling his brand globally & onboarding with Gibbon was one of the best suggestions. It's so easy to use and I don't have to worry about anything else. The content is always high quality and the customer service is impeccable.",
    image_5: "desktop_testimonials_v2_5.png",
    content_5: "The content they generate is always top notch, their technology is the best in the market, and their 24/7 support never leaves me hanging. I am so glad that I found Gibbon because it has made my life so much easier.",
    image_6: "desktop_testimonials_v2_6.png",
    content_6: "Gibbon’s PLUG & PLAY solution with its multiple features like white label books, live classes, and live proctoring exams helps our business be promoted well in the online space. Our business’ profit increased by 4X.",
    image_7: "desktop_testimonials_v2_7.png",
    content_7: "I am a business owner and Gibbon has helped me grow my business tremendously. I love how easy it is to use and the features that it offers. The white label books, live classes, and live proctoring exams are just some of the features that have helped my business to grow.",
    image_8: "desktop_testimonials_v2_8.png",
    content_8: "Gibbon has been a lifesaver for my career. With the multiple features like study notes, live classes, and live proctoring exams Gibbon has helped me promote my teaching skills. I am so glad I found Gibbon offering full security & robust technology. It has increased my earnings tremendously.",
    image_9: "desktop_testimonials_v2_9.png",
    content_9: "Gibbon’s Plug & Play solution is best in the market in terms of content, technology, and of course 24/7 support. EduGorilla is helping our business to grow online at a faster rate via their state of art features like AI & ML.",
    image_10: "desktop_testimonials_v2_10.png",
    content_10: "It offers us all the features that are required for setting up any online educational platform, and with more than 4 million high-quality questions. Regular current affairs updates, interactive live class feature and E-library is a plus point of this.",
    image_11: "desktop_testimonials_v2_11.png",
    content_11: "I love Gibbon. The way it seamlessly integrates with my school's attendance system is just brilliant. It also has a great, modern interface and the cost-effectiveness is just unbeatable. I have been using it for about a year now and I can't imagine ever going back to paper attendance sheets again!",
    image_12: "desktop_testimonials_v2_12.png",
    content_12: "Gibbon is fantastic which has all qualities essential for Online Educational Platforms covering more than 4 million high grade questions of all government examinations. Regular current affairs updates, interactive live class feature and E-library is a plus point of this.",
}

export default DesktopTestimonialV2