import './PPCSolutions.css'
import { Component, createRef } from 'react'
import $ from 'jquery'
import DesktopLine from '../../../homepage/desktop/DesktopLine'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../../assets', false, /\.(png|jpe?g|gif|svg)$/));
const images2 = importAll(require.context('../../../homepage/desktop/desktop_testimonial_v2/assets', false, /\.(png|jpe?g|svg)$/));

class PPCSolutions extends Component {

    constructor(props) {
        super(props)
        this.desktop_scroller_content = [
            {
                image: images['scroller_v2_1.png'].default,
                heading: <>{"Tech + Content +"}<br />{"Support, 24x7"}</>,
                content: "Get Ready-made content from Kindergarten to higher education & beyond with robust technology & dedicated support.",
            },
            {
                image: images['scroller_v2_2.png'].default,
                heading: <>{"Conduct Online"}<br />{"Tests & Classes"}</>,
                content: <>{"Gibbon’s user-friendly interface makes it "}<br />{"simple for you to conduct Online Tests, LIVE Classes & much more."}</>,
            },
            {
                image: images['scroller_v2_3.png'].default,
                heading: "LIVE Proctoring Examination ",
                content: "Conduct tests like Scholarships, All-India Tests, and others using our LIVE Proctoring feature.",
            },
            {
                image: images['scroller_v2_4.png'].default,
                heading: <>{"Record LIVE"}<br />{"Classes"}</>,
                content: "Give your students a ‘watch-later’ feature & record LIVE Classes for multiple viewings."
            },
            {
                image: images['scroller_v2_5.png'].default,
                heading: <>{"Create & Sell"}<br />{"Video Course"}</>,
                content: "Upload your content in advance or Go LIVE and sell it at your own marked price."
            },
            {
                image: images["scroller_v2_6.png"].default,
                heading: <>{"Create/Upload"}<br />{"Own Content"}</>,
                content: "Gibbon enables you to create or upload your own Tests, Courses, E-library.",
            },
            {
                image: images['scroller_v2_7.png'].default,
                heading: <>{"Complete "}<br />{"Marketing Setup"}</>,
                content: "Optimize your landing page content, brand image & grow your online presence.",
            },
            {
                image: images['scroller_v2_8.png'].default,
                heading: <>{"Go LIVE in Just 30"}<br />{" Minutes!"}</>,
                content: "Be ready with your marketing collateral as going LIVE with Gibbon only takes 30 minutes."
            },
            {
                image: images['scroller_v2_9.png'].default,
                heading: <>{"Clear All Your"}<br />{"Doubts"}<br /></>,
                content: "Clear up any confusions with our dedicated engagement team & grow your business.",
            },
        ]

        this.state = {
            show_left_arrow: false,
            show_right_arrow: true
        }
        this.position_counter = 0;
        this.solutions_scroll_step = null;
        this.ref_solution_child = this.desktop_scroller_content.map(() => { return createRef(); });
        this.ref_solutions_parent = createRef();
    }

    preSlideAction() {
        if (this.position_counter >= 0) {
            this.position_counter -= 1;
        }
        $(this.ref_solutions_parent.current).animate({
            scrollLeft: this.position_counter * this.solutions_scroll_step
        }, 500, () => {
            let x_quard_diff_first_child = this.ref_solutions_parent.current.getBoundingClientRect().left - this.ref_solution_child[0].current.getBoundingClientRect().left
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
        if (this.position_counter < this.desktop_scroller_content.length) {
            this.position_counter += 1;
        }
        $(this.ref_solutions_parent.current).animate({
            scrollLeft: this.position_counter * this.solutions_scroll_step
        }, 500, () => {
            let x_quard_diff_last_child = this.ref_solution_child[this.desktop_scroller_content.length - 1].current.getBoundingClientRect().right - this.ref_solutions_parent.current.getBoundingClientRect().right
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
        this.solutions_scroll_step = this.ref_solution_child[2].current.getBoundingClientRect().left - this.ref_solutions_parent.current.getBoundingClientRect().left;
    }

    render() {
        return (
            <div className="row desktop_solutions_container_ppc">
                <div className="col-12" style={{ marginLeft: '2%' }}>
                    <div className="ppc_desktop_solution_cards_heading_v2">Gibbon’s <br /> <span style={{ color: "#020202" }}>Plug {'&'} Play Solution</span>
                        <div style={{ marginTop: "1.5%", marginBottom: '2%' }}>
                            <DesktopLine />
                        </div>
                    </div>
                    <div className="row">
                        <div className="col-1">
                            {this.state.show_left_arrow === false ? ''
                                :
                                <button onClick={() => this.preSlideAction()} className="ppc_left_slider_arrow_v22">
                                    <img src={images2['left_arrow_testimonial_v2.png'].default} loading="lazy" alt='left_arrow' />
                                </button>
                            }
                        </div>
                        <div className="col-10">
                            <div className="scrollmenu ppc_solutions_scroller d-flex w-100" ref={this.ref_solutions_parent}>
                                {this.desktop_scroller_content.map((desktop_solution_cards, index) => {
                                    return (
                                        <div className="col-4 ppc_desktop_solution_card_container_v2" key={index} ref={this.ref_solution_child[index]}>
                                            <div className='desktop_solution_image_container_v2'>
                                                <img className="desktop_solution_card_img_v2" id={`solution_card_img_${index}`} src={desktop_solution_cards.image} alt='scroller' />
                                            </div>
                                            <p className="desktop_solution_card_heading_v2">{desktop_solution_cards.heading}</p>
                                            <p className="desktop_solution_card_content_v2">{desktop_solution_cards.content}</p>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                        <div className="col-1">
                            {this.state.show_right_arrow === false ? ''
                                :
                                <button onClick={() => this.nextSlideAction()} className="ppc_right_slider_arrow_v22">
                                    <img src={images2['right_arrow_testimonial_v2.png'].default} loadings="lazy" alt='right_arrow' />
                                </button>
                            }
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}

export default PPCSolutions